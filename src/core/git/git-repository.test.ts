import { describe, expect, test } from "vitest";
import { CommandNotFoundError, type CommandRunner } from "./command-runner.ts";
import { GitRepository } from "./git-repository.ts";

function fakeGit(versionOutput: string): CommandRunner {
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
    await expect(GitRepository.open(fakeGit("git version 2.29.3\n"), "/")).rejects.toThrow(
      "Hawat needs git 2.30 or newer; this is git 2.29.3.",
    );
  });

  test.each([
    "git version 2.30.0\n",
    "git version 2.39.3 (Apple Git-145)\n",
    "git version 2.41.0.windows.1\n",
    "git version 3.0.0\n",
  ])("accepts %s", async (versionOutput) => {
    await expect(GitRepository.open(fakeGit(versionOutput), "/")).rejects.toThrow(
      "isn't in a git repository",
    );
  });
});
