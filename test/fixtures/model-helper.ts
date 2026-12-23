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
import { inAnotherPlace } from "./varied-environment.ts";

const goldenFolder = join(dirname(fileURLToPath(import.meta.url)), "..", "golden");
const fixedBuild = { hawatVersion: "0.0.0", buildHash: "000000000000" };

type Build = (directory: string) => Promise<ChangeModel>;

// Builds the model twice where it is and once as another machine would, and requires identical
// bytes (CODE-STANDARDS: determinism).
async function deterministic(directory: string, build: Build): Promise<ChangeModel> {
  const first = await build(directory);
  expect(canonicalJson(await build(directory))).toBe(canonicalJson(first));
  expect(canonicalJson(await inAnotherPlace(directory, build))).toBe(canonicalJson(first));
  return first;
}

export function modelOf(directory: string, range: string): Promise<ChangeModel> {
  const target = parseTarget(range);
  if (target.kind !== "range") throw new Error("expected a range");
  return deterministic(directory, async (at) => {
    const repository = await GitRepository.open(runCommand, at);
    const resolved = await resolveRange(repository, target, () => {});
    return createChangeModel(repository, resolved, fixedBuild, () => {});
  });
}

// The model of the current work, checked like modelOf.
export function localModelOf(directory: string): Promise<ChangeModel> {
  return deterministic(directory, async (at) => {
    const repository = await GitRepository.open(runCommand, at);
    const resolved = await resolveCurrentWork(repository);
    return createLocalChangeModel(repository, nodeFileSystem, resolved, fixedBuild, () => {});
  });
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
