import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { buildViewer } from "../../scripts/prepare-viewer.ts";
import { git, removeTemporaryDirectories } from "../fixtures/fixture-repository.ts";
import { largeChangeRepository } from "./large-change.ts";

const seconds = 30;
const bytes = 5_000_000;

await buildViewer();
const repository = largeChangeRepository();
try {
  const changed = git(repository, "diff", "--name-status", "-M", "master", "feature")
    .trim()
    .split("\n");
  const kinds = Map.groupBy(changed, (line) => line[0]);
  const summary = [...kinds].map(([kind, lines]) => `${kind} ${lines.length}`).join(", ");

  const cli = fileURLToPath(new URL("../../src/cli/hawat.ts", import.meta.url));
  const started = performance.now();
  const output = execFileSync(process.execPath, [cli, "master..feature", "--no-open"], {
    cwd: repository,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const took = (performance.now() - started) / 1000;
  const size = statSync(output.trimEnd().split("\n").at(-1) ?? "").size;

  console.log(`${changed.length} changed files (${summary}), ${availableParallelism()} cores`);
  console.log(`time ${took.toFixed(1)} s (at most ${seconds} s)`);
  console.log(`review file ${(size / 1e6).toFixed(2)} MB (at most ${bytes / 1e6} MB)`);
  if (changed.length !== 100 || took > seconds || size > bytes) process.exitCode = 1;
} finally {
  removeTemporaryDirectories();
}
