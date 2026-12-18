import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";
import { runCommand } from "../../src/core/git/command-runner.ts";
import { GitRepository } from "../../src/core/git/git-repository.ts";
import type { ChangeModel } from "../../src/core/model/change-model.ts";
import { canonicalJson } from "../../src/core/model/canonical-json.ts";
import { nodeFileSystem } from "../../src/core/file-system.ts";
import { createChangeModel, createLocalChangeModel } from "../../src/core/model/create-model.ts";
import { parseTarget } from "../../src/core/target/parse-target.ts";
import { resolveCurrentWork } from "../../src/core/target/resolve-current-work.ts";
import { resolveRange } from "../../src/core/target/resolve-range.ts";

const goldenFolder = join(dirname(fileURLToPath(import.meta.url)), "..", "golden");
const fixedBuild = { hawatVersion: "0.0.0", buildHash: "000000000000" };

// Builds the model of a range twice and requires identical bytes (CODE-STANDARDS: determinism).
export async function modelOf(directory: string, range: string): Promise<ChangeModel> {
  const target = parseTarget(range);
  if (target.kind !== "range") throw new Error("expected a range");
  const build = async () => {
    const repository = await GitRepository.open(runCommand, directory);
    const resolved = await resolveRange(repository, target, () => {});
    return createChangeModel(repository, resolved, fixedBuild, () => {});
  };
  const first = await build();
  expect(canonicalJson(await build())).toBe(canonicalJson(first));
  return first;
}

// The model of the current work, built twice like modelOf.
export async function localModelOf(directory: string): Promise<ChangeModel> {
  const build = async () => {
    const repository = await GitRepository.open(runCommand, directory);
    const resolved = await resolveCurrentWork(repository);
    return createLocalChangeModel(repository, nodeFileSystem, resolved, fixedBuild, () => {});
  };
  const first = await build();
  expect(canonicalJson(await build())).toBe(canonicalJson(first));
  return first;
}

// The golden model to compare with. Golden files change only with an explanation in the PR;
// HAWAT_UPDATE_GOLDEN=1 rewrites them.
export function goldenFor(name: string, model: ChangeModel): unknown {
  const file = join(goldenFolder, `${name}.json`);
  if (process.env["HAWAT_UPDATE_GOLDEN"] === "1") {
    writeFileSync(file, `${JSON.stringify(model, null, 2)}\n`);
  }
  return JSON.parse(readFileSync(file, "utf8"));
}
