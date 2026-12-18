import { fileURLToPath } from "node:url";
import type { FileSystem } from "../core/file-system.ts";
import type { CommandRunner } from "../core/git/command-runner.ts";
import { GitRepository } from "../core/git/git-repository.ts";
import {
  InvalidArgumentsProblem,
  internalErrorMessage,
  problems,
  UserFixableProblem,
} from "../core/problems.ts";
import { resolvePullRequest } from "../core/github/pull-request.ts";
import { computeBuildHash } from "../core/model/build-hash.ts";
import { createChangeModel, createLocalChangeModel } from "../core/model/create-model.ts";
import { parseTarget } from "../core/target/parse-target.ts";
import { resolveCurrentWork } from "../core/target/resolve-current-work.ts";
import { resolveRange } from "../core/target/resolve-range.ts";
import { clean } from "../store/clean.ts";
import { helpText, parseArguments } from "./parse-arguments.ts";

const hawatRoot = fileURLToPath(new URL("../..", import.meta.url));

export type CliEnvironment = {
  argumentList: readonly string[];
  workingDirectory: string;
  hawatVersion: string;
  runCommand: CommandRunner;
  fileSystem: FileSystem;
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
  const target = command.kind === "clean" ? undefined : parseTarget(command.target);
  const repository = await GitRepository.open(environment.runCommand, environment.workingDirectory);
  if (target === undefined) return environment.writeOutput(`${await clean(repository)}\n`);
  const reportProgress = (line: string) => environment.writeError(`${line}\n`);
  const build = { hawatVersion: environment.hawatVersion, buildHash: computeBuildHash(hawatRoot) };
  if (target.kind === "current-work") {
    const resolved = await resolveCurrentWork(repository);
    await createLocalChangeModel(
      repository,
      environment.fileSystem,
      resolved,
      build,
      reportProgress,
    );
  } else {
    const resolved =
      target.kind === "pull-request"
        ? await resolvePullRequest(repository, environment.runCommand, target, reportProgress)
        : await resolveRange(repository, target, reportProgress);
    await createChangeModel(repository, resolved, build, reportProgress);
  }
  throw problems.notBuiltYet("Writing review files");
}
