import { runCommand } from "../../src/core/git/command-runner.ts";
import { runHawat } from "../../src/cli/run-hawat.ts";

export async function runCli(workingDirectory: string, ...argumentList: string[]) {
  let output = "";
  let error = "";
  const exitCode = await runHawat({
    argumentList,
    workingDirectory,
    hawatVersion: "0.0.0-test",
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
