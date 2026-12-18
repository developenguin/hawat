import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import {
  CommandNotFoundError,
  type CommandRunner,
  runCommand,
} from "../../src/core/git/command-runner.ts";
import {
  cloneWithoutFeatureBranch,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCliWith } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

type GhResponse = { exitCode: number; stdout?: string; stderr?: string };

function withFakeGh(responses: Record<string, GhResponse>): CommandRunner {
  return async (request) => {
    if (request.command !== "gh") return runCommand(request);
    const response = responses[request.args.slice(0, 2).join(" ")] ?? { exitCode: 0 };
    return {
      exitCode: response.exitCode,
      stdout: Buffer.from(response.stdout ?? ""),
      stderr: response.stderr ?? "",
    };
  };
}

// A clone of acme/shop that has master but not the feature branch of PR 42.
function cloneWithoutPullRequestCommits(options: { unreachableRemote?: boolean } = {}) {
  const { clone, origin, base, head } = cloneWithoutFeatureBranch();
  git(clone, "remote", "set-url", "origin", "https://github.com/acme/shop.git");
  const fetchUrl = options.unreachableRemote ? "http://127.0.0.1:9/shop.git" : origin;
  git(clone, "config", `url.${fetchUrl}.insteadOf`, "https://github.com/acme/shop.git");
  return { clone, base, head };
}

// A fake gh whose pr view returns PR 42 of acme/shop, with these fields replaced.
function ghShowing(fields: Record<string, unknown>): CommandRunner {
  const pullRequest = JSON.stringify({
    number: 42,
    title: "Add feature",
    url: "https://github.com/acme/shop/pull/42",
    state: "OPEN",
    baseRefName: "master",
    headRefName: "feature",
    mergeCommit: null,
    ...fields,
  });
  return withFakeGh({ "pr view": { exitCode: 0, stdout: pullRequest } });
}

const prNotFound = {
  exitCode: 1,
  stderr: "GraphQL: Could not resolve to a PullRequest with the number of 99999.",
};

const ghMissing: CommandRunner = async (request) => {
  if (request.command === "gh") throw new CommandNotFoundError("gh");
  return runCommand(request);
};

describe("PR targets", () => {
  test("fetches missing PR commits into refs/hawat only", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    // A second matching remote: origin still wins.
    git(clone, "remote", "add", "aaa", "git@github.com:ACME/shop");
    // The base branch moved on after the PR branched: the review compares against the fork point.
    git(clone, "commit", "--quiet", "--allow-empty", "--message", "later");
    const movedBase = git(clone, "rev-parse", "HEAD").trim();
    const remoteRefsBefore = git(clone, "for-each-ref", "refs/remotes", "refs/heads");
    const gh = ghShowing({ baseRefOid: movedBase, headRefOid: head });

    const result = await runCliWith(gh, clone, "42");

    expect(result.error).toBe(
      [
        "Resolving PR #42 …",
        "Fetching PR #42 from origin …",
        `Reading 1 files at ${base.slice(0, 7)} and 2 files at ${head.slice(0, 7)} …`,
        "Comparing 1 changed files …",
        "Writing review files isn't available in this version of Hawat yet.\n",
      ].join("\n"),
    );
    expect(git(clone, "rev-parse", "refs/hawat/pull/42/head").trim()).toBe(head);
    expect(git(clone, "for-each-ref", "refs/remotes", "refs/heads")).toBe(remoteRefsBefore);
    expect(existsSync(join(clone, ".git", "FETCH_HEAD"))).toBe(false);
  });

  test("Unknown PR", async () => {
    const { clone } = cloneWithoutPullRequestCommits();
    const gh = withFakeGh({
      "pr view": prNotFound,
      "repo view": { exitCode: 0, stdout: "acme/shop\n" },
    });
    expect((await runCliWith(gh, clone, "99999")).error).toContain(
      "PR #99999 wasn't found in acme/shop.\n",
    );
  });

  test("gh missing", async () => {
    const { clone } = cloneWithoutPullRequestCommits();
    expect(await runCliWith(ghMissing, clone, "42")).toMatchObject({
      exitCode: 1,
      error: expect.stringContaining(
        "PR targets need the GitHub CLI (gh). Install it from https://cli.github.com, or review a range instead: hawat <base>..<head>\n",
      ),
    });
  });

  test.each([
    [
      "gh not signed in",
      { exitCode: 1, stderr: "You are not logged into any GitHub hosts." },
      prNotFound.stderr,
      "The GitHub CLI isn't signed in. Run gh auth login, or review a range instead: hawat <base>..<head>",
    ],
    [
      "gh can't reach GitHub",
      { exitCode: 1, stderr: "X Failed to log in to github.com: dial tcp: lookup api.github.com" },
      "error connecting to api.github.com",
      "Couldn't reach GitHub to look up PR #42. Check your connection, or review commits you already have: hawat <base>..<head>",
    ],
    [
      "GitHub unreachable while signed in",
      { exitCode: 0 },
      "error connecting to api.github.com",
      "Couldn't reach GitHub to look up PR #42. Check your connection, or review commits you already have: hawat <base>..<head>",
    ],
    [
      "PR not found when gh can't name the repository",
      { exitCode: 0 },
      "no pull requests found for branch",
      "PR #42 wasn't found.",
    ],
    [
      "gh has no default repository",
      { exitCode: 0 },
      "No default remote repository has been set. To learn more, run: gh repo set-default --help",
      "The GitHub CLI doesn't know which repository to use here. Run gh repo set-default, or pass the PR's URL.",
    ],
  ])("%s", async (_situation, authStatus, viewStderr, message) => {
    const { clone } = cloneWithoutPullRequestCommits();
    const gh = withFakeGh({
      "pr view": { exitCode: 1, stderr: viewStderr },
      "auth status": authStatus,
      "repo view": { exitCode: 1 },
    });
    expect((await runCliWith(gh, clone, "42")).error).toContain(`${message}\n`);
  });

  test("Offline fetch", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits({ unreachableRemote: true });
    const gh = ghShowing({ baseRefOid: base, headRefOid: head });
    expect((await runCliWith(gh, clone, "42")).error).toContain(
      "Couldn't reach origin to fetch PR #42. Check your connection, or review commits you already have: hawat <base>..<head>\n",
    );
  });

  test("PR from another repository", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const url = "https://github.com/other/repo/pull/7";
    const gh = ghShowing({ number: 7, url, baseRefOid: base, headRefOid: head });
    expect((await runCliWith(gh, clone, url)).error).toContain(
      `PR ${url} belongs to other/repo, which none of this clone's remotes point to. Add it as a remote or review it in its own clone.\n`,
    );
  });

  test("an unexpected gh failure is an internal error", async () => {
    const { clone } = cloneWithoutPullRequestCommits();
    const gh = withFakeGh({ "pr view": { exitCode: 1, stderr: "something new" } });
    expect((await runCliWith(gh, clone, "42")).exitCode).toBe(3);
  });

  test("a PR base commit the remote doesn't have", async () => {
    const { clone, base } = cloneWithoutPullRequestCommits();
    const missing = "d".repeat(40);
    const gh = ghShowing({ baseRefOid: missing, headRefOid: base });
    expect(await runCliWith(gh, clone, "42")).toMatchObject({
      exitCode: 1,
      error: expect.stringContaining("origin doesn't have commit ddddddd"),
    });
  });

  test("Merged PR", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const merge = "c".repeat(40);
    const gh = ghShowing({
      state: "MERGED",
      mergeCommit: { oid: merge },
      baseRefOid: base,
      headRefOid: head,
    });
    expect((await runCliWith(gh, clone, "42")).error).toContain(
      `PR #42 is merged. Hawat reviews open PRs; for this one use a range, for example hawat ${merge}^1..${merge}.
`,
    );
  });

  test("Closed PR", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const gh = ghShowing({ state: "CLOSED", baseRefOid: base, headRefOid: head });
    expect((await runCliWith(gh, clone, "42")).error).toContain(
      `PR #42 is closed. Hawat reviews open PRs; for this one use a range, for example hawat ${base}...${head}.
`,
    );
  });
});
