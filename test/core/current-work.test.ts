import { afterAll, describe, expect, test } from "vitest";
import { runCommand } from "../../src/core/git/command-runner.ts";
import { GitRepository } from "../../src/core/git/git-repository.ts";
import { resolveCurrentWork } from "../../src/core/target/resolve-current-work.ts";
import {
  addBareOrigin,
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCli } from "../cli/run-cli.ts";

afterAll(removeTemporaryDirectories);

const sha = (directory: string, revision: string) => git(directory, "rev-parse", revision).trim();

// "feature" branches off master's first commit; master then moves on.
function repositoryWithOrigin(options: { setHead: boolean }) {
  const directory = buildFixtureRepository([
    { files: { "a.ts": "a" } },
    { branch: "feature", files: { "b.ts": "b" } },
    { branch: "master", files: { "c.ts": "c" } },
  ]);
  addBareOrigin(directory);
  // git 2.48 and newer set origin/HEAD on fetch, older ones don't: either way, state it.
  git(directory, "remote", "set-head", "origin", options.setHead ? "master" : "--delete");
  return directory;
}

async function resolve(directory: string) {
  return resolveCurrentWork(await GitRepository.open(runCommand, directory));
}

describe("current work comparison point", () => {
  test("is the last commit shared with the default branch", async () => {
    const directory = repositoryWithOrigin({ setHead: true });
    git(directory, "checkout", "--quiet", "feature");
    expect(await resolve(directory)).toEqual({
      base: { commit: sha(directory, "master~1"), label: "master" },
      head: { label: "working tree" },
      local: true,
    });
  });

  test.each([
    [
      "on the default branch",
      (directory: string) => git(directory, "checkout", "--quiet", "master"),
    ],
    [
      "with a detached HEAD",
      (directory: string) => git(directory, "checkout", "--quiet", "--detach", "feature"),
    ],
  ])("is HEAD %s", async (_situation, checkout) => {
    const directory = repositoryWithOrigin({ setHead: true });
    checkout(directory);
    expect((await resolve(directory)).base).toEqual({
      commit: sha(directory, "HEAD"),
      label: "HEAD",
    });
  });

  test("is HEAD without any remote", async () => {
    const directory = buildFixtureRepository([{ files: { "a.ts": "a" } }]);
    expect((await resolve(directory)).base.label).toBe("HEAD");
  });

  test("is HEAD when detached, even if the default branch is unknown", async () => {
    const directory = repositoryWithOrigin({ setHead: false });
    git(directory, "checkout", "--quiet", "--detach", "feature");
    expect((await resolve(directory)).base.label).toBe("HEAD");
  });

  test("uses the upstream remote of the current branch", async () => {
    const directory = repositoryWithOrigin({ setHead: false });
    git(
      directory,
      "remote",
      "add",
      "upstream",
      git(directory, "remote", "get-url", "origin").trim(),
    );
    git(directory, "fetch", "--quiet", "upstream");
    git(directory, "remote", "set-head", "upstream", "master");
    git(directory, "checkout", "--quiet", "feature");
    git(directory, "config", "branch.feature.remote", "upstream");
    expect((await resolve(directory)).base).toEqual({
      commit: sha(directory, "master~1"),
      label: "master",
    });
  });

  test("Default branch unknown when origin/HEAD points at a missing branch", async () => {
    const directory = repositoryWithOrigin({ setHead: true });
    git(directory, "checkout", "--quiet", "feature");
    git(directory, "update-ref", "-d", "refs/remotes/origin/master");
    expect((await runCli(directory)).error).toContain("origin/HEAD isn't set");
  });

  test("Default branch unknown", async () => {
    const directory = repositoryWithOrigin({ setHead: false });
    git(directory, "checkout", "--quiet", "feature");
    expect(await runCli(directory)).toEqual({
      exitCode: 1,
      output: "",
      error:
        "Can't tell which branch is this repository's main one, because origin/HEAD isn't set. Run git remote set-head origin --auto to set it, or give a range.\n",
    });
  });
});
