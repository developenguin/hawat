import { nodeFileSystem } from "../../src/core/file-system.ts";
import { type CommandRunner, runCommand } from "../../src/core/git/command-runner.ts";
import { runHawat } from "../../src/cli/run-hawat.ts";

export function runCli(workingDirectory: string, ...argumentList: string[]) {
  return runCliWith(runCommand, workingDirectory, ...argumentList);
}

export async function runCliWith(
  runner: CommandRunner,
  workingDirectory: string,
  ...argumentList: string[]
) {
  let output = "";
  let error = "";
  const exitCode = await runHawat({
    argumentList,
    workingDirectory,
    hawatVersion: "0.0.0-test",
    runCommand: runner,
    fileSystem: nodeFileSystem,
    writeOutput: (text) => {
      output += text;
    },
    writeError: (text) => {
      error += text;
    },
  });
  return { exitCode, output, error };
}
