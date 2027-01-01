import { existsSync, readFileSync } from "node:fs";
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
import { embeddedModel, runCliWith } from "./run-cli.ts";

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
    body: "",
    url: "https://github.com/acme/shop/pull/42",
    state: "OPEN",
    baseRefName: "master",
    headRefName: "feature",
    mergeCommit: null,
    ...fields,
  });
  return withFakeGh({ "pr view": { exitCode: 0, stdout: pullRequest } });
}

// A fake gh that knows PRs 42 and 43 of acme/shop, both from the same branch.
function pullRequests(baseRefOid: string, headRefOid: string): CommandRunner {
  return async (request) => {
    if (request.command !== "gh") return runCommand(request);
    const number = Number(request.args[2]);
    const stdout = JSON.stringify({
      number,
      title: `Add feature ${number}`,
      body: "",
      url: `https://github.com/acme/shop/pull/${number}`,
      state: "OPEN",
      baseRefName: "master",
      headRefName: "feature",
      baseRefOid,
      headRefOid,
      mergeCommit: null,
    });
    return { exitCode: 0, stdout: Buffer.from(stdout), stderr: "" };
  };
}

async function reviewsOf42And43(together: boolean) {
  const { clone, base, head } = cloneWithoutPullRequestCommits();
  const gh = pullRequests(base, head);
  const run = (number: string) => runCliWith(gh, clone, number);
  const results = together
    ? await Promise.all([run("42"), run("43")])
    : [await run("42"), await run("43")];
  expect(results.map(({ exitCode }) => exitCode)).toEqual([0, 0]);
  expect(git(clone, "rev-parse", "refs/hawat/pull/42/head").trim()).toBe(head);
  return results.map(({ output }) => readFileSync(output.trimEnd()));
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
  test("PR commits not yet local are fetched into refs/hawat only", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    // A second matching remote: origin still wins.
    git(clone, "remote", "add", "aaa", "git@github.com:ACME/shop");
    // The base branch moved on after the PR branched: the review compares against the fork point.
    git(clone, "commit", "--quiet", "--allow-empty", "--message", "later");
    const movedBase = git(clone, "rev-parse", "HEAD").trim();
    const remoteRefsBefore = git(clone, "for-each-ref", "refs/remotes", "refs/heads");
    const gh = ghShowing({ baseRefOid: movedBase, headRefOid: head });
    const userState = () =>
      [
        git(clone, "rev-parse", "HEAD"),
        git(clone, "ls-files", "--stage"),
        git(clone, "status", "--porcelain", "--ignored=no", "--untracked-files=all"),
        git(clone, "stash", "list"),
      ].join("\n--\n");
    const before = userState();

    const result = await runCliWith(gh, clone, "42");
    expect(userState()).toBe(before);

    expect(result.error).toBe(
      [
        "Resolving PR #42 …",
        "Fetching PR #42 from origin …",
        `Reading 1 files at ${base.slice(0, 7)} and 2 files at ${head.slice(0, 7)} …`,
        "Comparing 1 changed files …",
        "Writing review …",
        "Not opening a browser here (no display). Open the file above.\n",
      ].join("\n"),
    );
    expect(result.exitCode).toBe(0);
    expect(existsSync(result.output.trimEnd())).toBe(true);
    expect(git(clone, "rev-parse", "refs/hawat/pull/42/head").trim()).toBe(head);
    expect(git(clone, "for-each-ref", "refs/remotes", "refs/heads")).toBe(remoteRefsBefore);
    expect(existsSync(join(clone, ".git", "FETCH_HEAD"))).toBe(false);
  });

  test("PR URL target: the base branch's fork point is reviewed against the head", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const gh = ghShowing({ baseRefOid: base, headRefOid: head });
    const result = await runCliWith(gh, clone, "https://github.com/acme/shop/pull/42");
    expect(result.exitCode).toBe(0);
    expect(result.output).toMatch(/\/\.hawat\/reviews\/pr-42-[0-9a-f]{12}\.html\n$/);
    const model = embeddedModel(result.output.trimEnd());
    expect(model.target).toMatchObject({
      kind: "pull-request",
      number: 42,
      title: "Add feature",
      url: "https://github.com/acme/shop/pull/42",
      base: { sha: base },
      head: { sha: head },
    });
  });

  test("Retitled PR gets a new fingerprint, and the same PR the same file", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const review = async (title: string) => {
      const gh = ghShowing({ baseRefOid: base, headRefOid: head, title });
      const { output } = await runCliWith(gh, clone, "42");
      return output.trimEnd();
    };
    const first = await review("Add feature");
    const again = await review("Add feature");
    const retitled = await review("Add a feature");
    expect(again).toBe(first);
    expect(retitled).not.toBe(first);
    expect(embeddedModel(retitled).fingerprint).not.toBe(embeddedModel(first).fingerprint);
    expect(existsSync(first) && existsSync(retitled)).toBe(true);
  });

  test("Edited description changes the fingerprint", async () => {
    const { clone, base, head } = cloneWithoutPullRequestCommits();
    const review = async (body: string) => {
      const gh = ghShowing({ baseRefOid: base, headRefOid: head, body });
      const { output } = await runCliWith(gh, clone, "42");
      return embeddedModel(output.trimEnd());
    };
    const first = await review("One\r\ntwo");
    expect(first.target).toMatchObject({ description: "One\ntwo" });
    expect((await review("One\ntwo")).fingerprint).toBe(first.fingerprint);
    expect((await review("One\nthree")).fingerprint).not.toBe(first.fingerprint);
  });

  test("Two reviews at once: PRs 42 and 43 fetched together match each run alone", async () => {
    const alone = await reviewsOf42And43(false);
    expect(await reviewsOf42And43(true)).toEqual(alone);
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
        "To review a pull request, Hawat needs the GitHub command-line tool (gh). Install it from https://cli.github.com, or review a range of commits instead: hawat <base>..<head>\n",
      ),
    });
  });

  test.each([
    [
      "gh not signed in",
      { exitCode: 1, stderr: "You are not logged into any GitHub hosts." },
      prNotFound.stderr,
      "The GitHub command-line tool (gh) isn't signed in. Run gh auth login, or review a range instead: hawat <base>..<head>",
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
      "The GitHub command-line tool (gh) doesn't know which repository to use here. Run gh repo set-default, or pass the PR's URL.",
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
