import { describe, expect, test } from "vitest";
import type { CommandRunner } from "../core/git/command-runner.ts";
import { helpText } from "./parse-arguments.ts";
import { runHawat } from "./run-hawat.ts";

const failingRunner: CommandRunner = async () => {
  throw new Error("boom");
};

async function run(argumentList: string[], runCommand: CommandRunner = failingRunner) {
  let output = "";
  let error = "";
  const exitCode = await runHawat({
    argumentList,
    workingDirectory: "/",
    hawatVersion: "1.2.3",
    runCommand,
    writeOutput: (text) => {
      output += text;
    },
    writeError: (text) => {
      error += text;
    },
  });
  return { exitCode, output, error };
}

describe("runHawat", () => {
  test("--help prints usage", async () => {
    expect(await run(["--help"])).toEqual({ exitCode: 0, output: helpText, error: "" });
  });

  test("--version prints the version", async () => {
    expect(await run(["--version"])).toEqual({ exitCode: 0, output: "1.2.3\n", error: "" });
  });

  test("an unexpected error prints the stack, then the report message, and exits 3", async () => {
    const result = await run(["a..b"]);
    expect(result.exitCode).toBe(3);
    expect(result.error).toMatch(/^Error: boom\n {4}at /);
    expect(result.error).toMatch(
      /\nSomething went wrong inside Hawat\. Report it at https:\/\/github\.com\/developenguin\/hawat\/issues with the output above\.\n$/,
    );
  });
});
