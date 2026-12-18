import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const createdDirectories: string[] = [];

export function git(directory: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: directory, encoding: "utf8" });
}

export function createTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "hawat-fixture-"));
  createdDirectories.push(directory);
  return directory;
}

export function removeTemporaryDirectories(): void {
  for (const directory of createdDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
}
