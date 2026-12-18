import { describe, expect, test } from "vitest";
import { UserFixableProblem } from "../problems.ts";
import type { CommandRunner } from "./command-runner.ts";
import { GitRepository } from "./git-repository.ts";

function fakeGit(showTopLevel: {
  exitCode: number;
  stdout?: string;
  stderr?: string;
}): CommandRunner {
  return async ({ args }) => {
    if (args[1] === "--show-toplevel") {
      const { exitCode, stdout = "", stderr = "" } = showTopLevel;
      return { exitCode, stdout: Buffer.from(stdout), stderr };
    }
    return { exitCode: 1, stdout: Buffer.from(""), stderr: "" };
  };
}

const gitWithTrailingSpaceRoot: CommandRunner = async ({ args }) => ({
  exitCode: 0,
  stdout: Buffer.from(args[1] === "--show-toplevel" ? "/repository \n" : "a".repeat(40)),
  stderr: "",
});

describe("opening a repository", () => {
  test("Not in a git repository", async () => {
    const stderr = "fatal: not a git repository (or any of the parent directories): .git\n";
    await expect(GitRepository.open(fakeGit({ exitCode: 128, stderr }), "/")).rejects.toThrow(
      "This folder isn't in a git repository. Run hawat inside the repository you want to review.",
    );
  });

  test("other failures are internal errors, not user problems", async () => {
    const stderr = "fatal: detected dubious ownership in repository at '/repository'\n";
    const opening = GitRepository.open(fakeGit({ exitCode: 128, stderr }), "/");
    await expect(opening).rejects.toThrow("dubious ownership");
    await expect(opening).rejects.not.toBeInstanceOf(UserFixableProblem);
  });

  test("keeps trailing spaces in the repository path", async () => {
    expect((await GitRepository.open(gitWithTrailingSpaceRoot, "/")).rootDirectory).toBe(
      "/repository ",
    );
  });
});
