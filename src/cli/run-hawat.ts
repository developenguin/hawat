import type { FileSystem } from "../core/file-system.ts";
import type { CommandRunner } from "../core/git/command-runner.ts";
import { GitRepository } from "../core/git/git-repository.ts";
import {
  InvalidArgumentsProblem,
  internalErrorMessage,
  UserFixableProblem,
} from "../core/problems.ts";
import { resolvePullRequest } from "../core/github/pull-request.ts";
import { computeBuildHash } from "../core/model/build-hash.ts";
import { loadBundle, render } from "../core/render/render.ts";
import { createChangeModel, createLocalChangeModel } from "../core/model/create-model.ts";
import { parseTarget } from "../core/target/parse-target.ts";
import { resolveCurrentWork } from "../core/target/resolve-current-work.ts";
import { resolveRange } from "../core/target/resolve-range.ts";
import { clean } from "../store/clean.ts";
import type { Launch } from "../store/launch.ts";
import { openInBrowser } from "../store/open-browser.ts";
import { writeReview } from "../store/store.ts";
import { helpText, parseArguments } from "./parse-arguments.ts";

export type CliEnvironment = {
  argumentList: readonly string[];
  workingDirectory: string;
  hawatVersion: string;
  hawatRoot: string;
  environmentVariables: Readonly<Record<string, string | undefined>>;
  platform: NodeJS.Platform;
  launch: Launch;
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

const openRepository = (environment: CliEnvironment) =>
  GitRepository.open(environment.runCommand, environment.workingDirectory);

async function runCommandLine(environment: CliEnvironment): Promise<void> {
  const command = parseArguments(environment.argumentList);
  if (command.kind === "help") return environment.writeOutput(helpText);
  if (command.kind === "version") return environment.writeOutput(`${environment.hawatVersion}\n`);
  if (command.kind === "clean") {
    const repository = await openRepository(environment);
    return environment.writeOutput(`${await clean(repository)}\n`);
  }
  const target = parseTarget(command.target);
  const repository = await openRepository(environment);
  const bundle = loadBundle(environment.hawatRoot);
  const reportProgress = (line: string) => environment.writeError(`${line}\n`);
  const build = {
    hawatVersion: environment.hawatVersion,
    buildHash: computeBuildHash(environment.hawatRoot),
  };
  const model =
    target.kind === "current-work"
      ? await createLocalChangeModel(
          repository,
          environment.fileSystem,
          await resolveCurrentWork(repository),
          build,
          reportProgress,
        )
      : await createChangeModel(
          repository,
          target.kind === "pull-request"
            ? await resolvePullRequest(repository, environment.runCommand, target, reportProgress)
            : await resolveRange(repository, target, reportProgress),
          build,
          reportProgress,
        );
  reportProgress("Writing review …");
  const path = await writeReview(repository, model, render(model, bundle));
  environment.writeOutput(`${path}\n`);
  if (!command.openBrowser) return;
  const note = await openInBrowser(path, {
    environmentVariables: environment.environmentVariables,
    platform: environment.platform,
    fileSystem: environment.fileSystem,
    launch: environment.launch,
  });
  if (note !== undefined) environment.writeError(`${note}\n`);
}
