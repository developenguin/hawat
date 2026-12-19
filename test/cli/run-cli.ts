import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeFileSystem } from "../../src/core/file-system.ts";
import { type CommandRunner, runCommand } from "../../src/core/git/command-runner.ts";
import type { Launch } from "../../src/store/launch.ts";
import type { ChangeModel } from "../../src/core/model/change-model.ts";
import { runHawat } from "../../src/cli/run-hawat.ts";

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

// Without a display and without options, no run opens a browser.
export async function runCliWithOptions(
  options: CliOptions,
  workingDirectory: string,
  ...argumentList: string[]
) {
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
  const html = readFileSync(reviewPath, "utf8");
  const json = /<script type="application\/json" id="hawat-model">(.*?)<\/script>/s.exec(html)?.[1];
  if (json === undefined) throw new Error(`No model in ${reviewPath}`);
  const model: ChangeModel = JSON.parse(json);
  return model;
}
