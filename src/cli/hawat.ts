#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { nodeFileSystem } from "../core/file-system.ts";
import { runCommand } from "../core/git/command-runner.ts";
import { runHawat } from "./run-hawat.ts";

const packageJson: unknown = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
);
const hawatVersion =
  typeof packageJson === "object" && packageJson !== null && "version" in packageJson
    ? String(packageJson.version)
    : "unknown";

process.exitCode = await runHawat({
  argumentList: process.argv.slice(2),
  workingDirectory: process.cwd(),
  hawatVersion,
  runCommand,
  fileSystem: nodeFileSystem,
  writeOutput: (text) => process.stdout.write(text),
  writeError: (text) => process.stderr.write(text),
});
