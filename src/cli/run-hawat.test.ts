import { describe, expect, test } from "vitest";
import { runCliWith } from "../../test/cli/run-cli.ts";
import type { CommandRunner } from "../core/git/command-runner.ts";
import { helpText } from "./parse-arguments.ts";

const failingRunner: CommandRunner = async () => {
  throw new Error("boom");
};

describe("runHawat", () => {
  test("--help prints usage", async () => {
    expect(await runCliWith(failingRunner, "/", "--help")).toEqual({
      exitCode: 0,
      output: helpText,
      error: "",
    });
  });

  test("--version prints the version", async () => {
    expect((await runCliWith(failingRunner, "/", "--version")).output).toBe("0.0.0-test\n");
  });

  test("an unexpected error prints the stack, then the report message, and exits 3", async () => {
    const result = await runCliWith(failingRunner, "/", "a..b");
    expect(result.exitCode).toBe(3);
    expect(result.error).toMatch(/^Error: boom\n {4}at /);
    expect(result.error).toMatch(
      /\nSomething went wrong inside Hawat\. Report it at https:\/\/github\.com\/developenguin\/hawat\/issues with the output above\.\n$/,
    );
  });
});
