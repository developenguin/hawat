import { describe, expect, test } from "vitest";
import { UserFixableProblem } from "../problems.ts";
import { CommandNotFoundError, type CommandRunner } from "./command-runner.ts";
import { GitRepository } from "./git-repository.ts";

function fakeGit(showTopLevel: {
  exitCode: number;
  stdout?: string;
  stderr?: string;
}): CommandRunner {
  return async ({ args }) => {
    if (args[0] === "--version")
      return { exitCode: 0, stdout: Buffer.from("git version 2.43.0\n"), stderr: "" };
    if (args[1] === "--show-toplevel") {
      const { exitCode, stdout = "", stderr = "" } = showTopLevel;
      return { exitCode, stdout: Buffer.from(stdout), stderr };
    }
    return { exitCode: 1, stdout: Buffer.from(""), stderr: "" };
  };
}

const gitWithTrailingSpaceRoot: CommandRunner = async ({ args }) => ({
  exitCode: 0,
  stdout: Buffer.from(
    { "--version": "git version 2.43.0\n", "--show-toplevel": "/repository \n" }[
      args.at(-1) ?? ""
    ] ?? "a".repeat(40),
  ),
  stderr: "",
});

describe("opening a repository", () => {
  test("Not in a git repository", async () => {
    const stderr = "fatal: not a git repository (or any of the parent directories): .git\n";
    await expect(GitRepository.open(fakeGit({ exitCode: 128, stderr }), "/")).rejects.toThrow(
      "This folder isn't in a git repository. Run hawat inside the repository you want to review.",
    );
  });

  test("No commits yet", async () => {
    await expect(
      GitRepository.open(fakeGit({ exitCode: 0, stdout: "/repository\n" }), "/"),
    ).rejects.toThrow("This repository has no commits yet, so there's nothing to compare.");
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

function gitWithVersion(versionOutput: string): CommandRunner {
  return async ({ args }) => ({
    exitCode: args[0] === "--version" ? 0 : 128,
    stdout: Buffer.from(args[0] === "--version" ? versionOutput : ""),
    stderr: "fatal: not a git repository (or any of the parent directories): .git\n",
  });
}

const missingGit: CommandRunner = async ({ command }) => {
  throw new CommandNotFoundError(command);
};

describe("git version check", () => {
  test("git not installed", async () => {
    await expect(GitRepository.open(missingGit, "/")).rejects.toThrow(
      "Hawat needs git. Install it from https://git-scm.com and try again.",
    );
  });

  test("git older than 2.30", async () => {
    await expect(GitRepository.open(gitWithVersion("git version 2.29.3\n"), "/")).rejects.toThrow(
      "Hawat needs git 2.30 or newer; this is git 2.29.3.",
    );
  });

  test.each([
    "git version 2.30.0\n",
    "git version 2.39.3 (Apple Git-145)\n",
    "git version 2.41.0.windows.1\n",
    "git version 3.0.0\n",
  ])("accepts %s", async (versionOutput) => {
    await expect(GitRepository.open(gitWithVersion(versionOutput), "/")).rejects.toThrow(
      "isn't in a git repository",
    );
  });
});

const gitWithSeveralMergeBases: CommandRunner = async ({ args }) => {
  const stdout: Record<string, string> = {
    "--version": "git version 2.43.0\n",
    "rev-parse": "/repository\n",
    "merge-base": `${"b".repeat(40)}\n${"a".repeat(40)}\n`,
  };
  return { exitCode: 0, stdout: Buffer.from(stdout[args[0] ?? ""] ?? ""), stderr: "" };
};

test("several merge-bases resolve to the smallest SHA", async () => {
  const repository = await GitRepository.open(gitWithSeveralMergeBases, "/repository");
  expect(await repository.findMergeBase("x", "y")).toBe("a".repeat(40));
});
