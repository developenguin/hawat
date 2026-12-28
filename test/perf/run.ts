import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { buildViewer } from "../../scripts/prepare-viewer.ts";
import { git, removeTemporaryDirectories } from "../fixtures/fixture-repository.ts";
import { largeChangeRepository, reExportedChangeRepository } from "./large-change.ts";

const seconds = 30;
const bytes = 5_000_000;

const cli = fileURLToPath(new URL("../../src/cli/hawat.ts", import.meta.url));

function review(repository: string) {
  const started = performance.now();
  const output = execFileSync(process.execPath, [cli, "master..feature", "--no-open"], {
    cwd: repository,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const took = (performance.now() - started) / 1000;
  const size = statSync(output.trimEnd().split("\n").at(-1) ?? "").size;
  console.log(`time ${took.toFixed(1)} s (at most ${seconds} s)`);
  console.log(`review file ${(size / 1e6).toFixed(2)} MB (at most ${bytes / 1e6} MB)`);
  if (took > seconds || size > bytes) process.exitCode = 1;
}

await buildViewer();
try {
  const repository = largeChangeRepository();
  const changed = git(repository, "diff", "--name-status", "-M", "master", "feature")
    .trim()
    .split("\n");
  const kinds = Map.groupBy(changed, (line) => line[0]);
  const summary = [...kinds].map(([kind, lines]) => `${kind} ${lines.length}`).join(", ");
  console.log(`${changed.length} changed files (${summary}), ${availableParallelism()} cores`);
  if (changed.length !== 100) process.exitCode = 1;
  review(repository);

  console.log("1 changed file, consumed by 100 through an index file");
  review(reExportedChangeRepository());
} finally {
  removeTemporaryDirectories();
}
