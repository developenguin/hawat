import { problems } from "../problems.ts";
import type { CommandResult, CommandRunner } from "./command-runner.ts";

export class GitRepository {
  private readonly runCommand: CommandRunner;
  readonly rootDirectory: string;

  private constructor(runCommand: CommandRunner, rootDirectory: string) {
    this.runCommand = runCommand;
    this.rootDirectory = rootDirectory;
  }

  static async open(runCommand: CommandRunner, workingDirectory: string): Promise<GitRepository> {
    const result = await runCommand({
      command: "git",
      args: ["rev-parse", "--show-toplevel"],
      workingDirectory,
    });
    if (result.stderr.includes("not a git repository")) throw problems.notInRepository();
    if (result.exitCode !== 0)
      throw new Error(`git rev-parse --show-toplevel failed: ${result.stderr}`);
    return new GitRepository(runCommand, result.stdout.toString("utf8").replace(/\n$/, ""));
  }

  async run(args: readonly string[], standardInput?: string): Promise<CommandResult> {
    return this.runCommand({
      command: "git",
      args,
      workingDirectory: this.rootDirectory,
      ...(standardInput === undefined ? {} : { standardInput }),
    });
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
}
