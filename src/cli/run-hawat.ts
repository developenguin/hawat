import type { CommandRunner } from "../core/git/command-runner.ts";
import { GitRepository } from "../core/git/git-repository.ts";
import {
  InvalidArgumentsProblem,
  internalErrorMessage,
  problems,
  UserFixableProblem,
} from "../core/problems.ts";
import { parseTarget } from "../core/target/parse-target.ts";
import { helpText, parseArguments } from "./parse-arguments.ts";

export type CliEnvironment = {
  argumentList: readonly string[];
  workingDirectory: string;
  hawatVersion: string;
  runCommand: CommandRunner;
  writeOutput: (text: string) => void;
  writeError: (text: string) => void;
};

export async function runHawat(environment: CliEnvironment): Promise<number> {
  try {
    await runCommandLine(environment);
    return 0;
  } catch (error) {
    if (error instanceof UserFixableProblem) {
      environment.writeError(`${error.message}\n`);
      return 1;
    }
    if (error instanceof InvalidArgumentsProblem) {
      environment.writeError(`${error.message}\n`);
      return 2;
    }
    const stack = error instanceof Error ? (error.stack ?? error.message) : String(error);
    environment.writeError(`${stack}\n${internalErrorMessage}\n`);
    return 3;
  }
}

async function runCommandLine(environment: CliEnvironment): Promise<void> {
  const command = parseArguments(environment.argumentList);
  if (command.kind === "help") return environment.writeOutput(helpText);
  if (command.kind === "version") return environment.writeOutput(`${environment.hawatVersion}\n`);
  if (command.kind === "clean") throw problems.notBuiltYet("hawat clean");

  const target = parseTarget(command.target);
  await GitRepository.open(environment.runCommand, environment.workingDirectory);
  if (target.kind === "pull-request") throw problems.notBuiltYet("Reviewing PRs");
  if (target.kind === "current-work") throw problems.notBuiltYet("Reviewing current work");
  throw problems.notBuiltYet("Reviewing ranges");
}
