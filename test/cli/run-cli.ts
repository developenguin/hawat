import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import { nodeFileSystem } from "../../src/core/file-system.ts";
import { type CommandRunner, runCommand } from "../../src/core/git/command-runner.ts";
import type { Launch } from "../../src/store/launch.ts";
import type { ChangeModel } from "../../src/core/model/change-model.ts";
import { runHawat } from "../../src/cli/run-hawat.ts";
import { embeddedModel as modelIn } from "../fixtures/embedded-model.ts";

export const hawatRoot = fileURLToPath(new URL("../..", import.meta.url));

export type CliOptions = {
  runner?: CommandRunner;
  environmentVariables?: Record<string, string | undefined>;
  platform?: NodeJS.Platform;
  launch?: Launch;
  // Whether /.dockerenv exists: tests never depend on the machine they run on.
  container?: boolean;
  hawatRoot?: string;
};

export function runCli(workingDirectory: string, ...argumentList: string[]) {
  return runCliWithOptions({}, workingDirectory, ...argumentList);
}

export function runCliWith(
  runner: CommandRunner,
  workingDirectory: string,
  ...argumentList: string[]
) {
  return runCliWithOptions({ runner }, workingDirectory, ...argumentList);
}

// The same review made again, without a browser, is the same file (CODE-STANDARDS: determinism).
export async function runCliWithOptions(
  options: CliOptions,
  workingDirectory: string,
  ...argumentList: string[]
) {
  const first = await runOnce(options, workingDirectory, ...argumentList);
  const review = first.output.trimEnd().split("\n").at(-1) ?? "";
  if (first.exitCode === 0 && review.endsWith(".html")) {
    const written = readFileSync(review);
    const again = await runOnce(options, workingDirectory, ...argumentList, "--no-open");
    expect(again.output.trimEnd().split("\n").at(-1)).toBe(review);
    expect(readFileSync(review).equals(written)).toBe(true);
  }
  return first;
}

// Without a display and without options, no run opens a browser.
async function runOnce(options: CliOptions, workingDirectory: string, ...argumentList: string[]) {
  let output = "";
  let error = "";
  const exitCode = await runHawat({
    argumentList,
    workingDirectory,
    hawatVersion: "0.0.0-test",
    hawatRoot: options.hawatRoot ?? hawatRoot,
    environmentVariables: options.environmentVariables ?? {},
    platform: options.platform ?? "linux",
    launch:
      options.launch ??
      (async () => {
        throw new Error("The test did not expect a browser to be opened");
      }),
    runCommand: options.runner ?? runCommand,
    fileSystem: {
      ...nodeFileSystem,
      kindOf: (path) =>
        path === "/.dockerenv"
          ? Promise.resolve({ kind: options.container ? "file" : "missing", executable: false })
          : nodeFileSystem.kindOf(path),
    },
    writeOutput: (text) => {
      output += text;
    },
    writeError: (text) => {
      error += text;
    },
  });
  return { exitCode, output, error };
}

// The model embedded in a written review.
export function embeddedModel(reviewPath: string): ChangeModel {
  return modelIn(readFileSync(reviewPath, "utf8"));
}
