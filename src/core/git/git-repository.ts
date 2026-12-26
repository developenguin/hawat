import { problems } from "../problems.ts";
import { type CommandResult, CommandNotFoundError, type CommandRunner } from "./command-runner.ts";

const minimumGitVersion = [2, 30] as const;

export class GitRepository {
  private readonly runCommand: CommandRunner;
  readonly rootDirectory: string;

  private constructor(runCommand: CommandRunner, rootDirectory: string) {
    this.runCommand = runCommand;
    this.rootDirectory = rootDirectory;
  }

  static async open(runCommand: CommandRunner, workingDirectory: string): Promise<GitRepository> {
    await checkGitVersion(runCommand, workingDirectory);
    const result = await runCommand({
      command: "git",
      args: ["rev-parse", "--show-toplevel"],
      workingDirectory,
    });
    if (result.stderr.includes("not a git repository")) throw problems.notInRepository();
    if (result.exitCode !== 0)
      throw new Error(`git rev-parse --show-toplevel failed: ${result.stderr}`);
    const repository = new GitRepository(
      runCommand,
      result.stdout.toString("utf8").replace(/\n$/, ""),
    );
    if ((await repository.resolveCommit("HEAD")) === undefined) throw problems.noCommitsYet();
    return repository;
  }

  async run(args: readonly string[], standardInput?: string | Buffer): Promise<CommandResult> {
    return this.runCommand({
      command: "git",
      args,
      workingDirectory: this.rootDirectory,
      ...(standardInput === undefined ? {} : { standardInput }),
    });
  }

  async runOrThrow(args: readonly string[], standardInput?: string | Buffer): Promise<Buffer> {
    const result = await this.run(args, standardInput);
    if (result.exitCode !== 0) {
      throw new Error(`git ${args.join(" ")} failed (${result.exitCode}): ${result.stderr}`);
    }
    return result.stdout;
  }

  async resolveCommit(revision: string): Promise<string | undefined> {
    const result = await this.run([
      "rev-parse",
      "--verify",
      "--quiet",
      "--end-of-options",
      `${revision}^{commit}`,
    ]);
    return result.exitCode === 0 ? result.stdout.toString("utf8").trim() : undefined;
  }

  // git can report several best common ancestors; the smallest SHA keeps the choice
  // independent of git's traversal order.
  async findMergeBase(first: string, second: string): Promise<string | undefined> {
    const result = await this.run(["merge-base", "--all", first, second]);
    if (result.exitCode === 1) return undefined;
    if (result.exitCode !== 0) throw new Error(`git merge-base failed: ${result.stderr}`);
    return result.stdout.toString("utf8").split("\n").filter(Boolean).toSorted()[0];
  }

  async isShallow(): Promise<boolean> {
    const output = await this.runOrThrow(["rev-parse", "--is-shallow-repository"]);
    return output.toString("utf8").trim() === "true";
  }
}

async function checkGitVersion(runCommand: CommandRunner, workingDirectory: string) {
  let result: CommandResult;
  try {
    result = await runCommand({ command: "git", args: ["--version"], workingDirectory });
  } catch (error) {
    if (error instanceof CommandNotFoundError) throw problems.gitNotInstalled();
    throw error;
  }
  const version = /(\d+)\.(\d+)[.\w]*/.exec(result.stdout.toString("utf8"));
  if (!version) throw new Error(`Unrecognised git version: ${result.stdout.toString("utf8")}`);
  const [major, minor] = [Number(version[1]), Number(version[2])];
  const [minimumMajor, minimumMinor] = minimumGitVersion;
  if (major < minimumMajor || (major === minimumMajor && minor < minimumMinor)) {
    throw problems.gitTooOld(version[0]);
  }
}
