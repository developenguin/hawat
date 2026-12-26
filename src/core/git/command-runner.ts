import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

export type CommandResult = {
  exitCode: number;
  stdout: Buffer;
  stderr: string;
};

export type CommandRequest = {
  command: string;
  args: readonly string[];
  workingDirectory: string;
  standardInput?: string | Buffer;
};

export class CommandNotFoundError extends Error {
  constructor(command: string) {
    super(`Command not found: ${command}`);
  }
}

export type CommandRunner = (request: CommandRequest) => Promise<CommandResult>;

// English messages keep stderr pattern matching stable; replace objects would make
// the same SHAs show different content on different machines.
const gitEnvironmentOverrides = {
  LC_ALL: "C",
  GIT_NO_REPLACE_OBJECTS: "1",
};

export const runCommand: CommandRunner = (request) =>
  new Promise((resolve, reject) => {
    const child = spawn(request.command, request.args, {
      cwd: request.workingDirectory,
      env: request.command === "git" ? { ...process.env, ...gitEnvironmentOverrides } : process.env,
      stdio: [request.standardInput === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout?.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr?.on("data", (chunk: Buffer) => stderrChunks.push(chunk));
    child.on("error", (error: NodeJS.ErrnoException) => {
      const commandMissing = error.code === "ENOENT" && existsSync(request.workingDirectory);
      reject(commandMissing ? new CommandNotFoundError(request.command) : error);
    });
    child.on("close", (exitCode) => {
      resolve({
        exitCode: exitCode ?? 1,
        stdout: Buffer.concat(stdoutChunks),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
      });
    });
    // A process that exits before reading all input closes the pipe; its exit code tells the rest.
    child.stdin?.on("error", () => {});
    child.stdin?.end(request.standardInput);
  });
