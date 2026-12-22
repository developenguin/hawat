#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeFileSystem } from "../core/file-system.ts";
import { launchDetached } from "../store/launch.ts";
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
  hawatRoot: fileURLToPath(new URL("../..", import.meta.url)),
  environmentVariables: process.env,
  platform: process.platform,
  launch: launchDetached,
  runCommand,
  fileSystem: nodeFileSystem,
  writeOutput: (text) => process.stdout.write(text),
  writeError: (text) => process.stderr.write(text),
});
