import { afterAll, describe, expect, test } from "vitest";
import { runCommand } from "../../src/core/git/command-runner.ts";
import { GitRepository } from "../../src/core/git/git-repository.ts";
import { listCommitFiles, readObjects } from "../../src/core/snapshot/commit-snapshot.ts";
import { parseTarget } from "../../src/core/target/parse-target.ts";
import { resolveRange } from "../../src/core/target/resolve-range.ts";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";

afterAll(removeTemporaryDirectories);

const directory = buildFixtureRepository([
  { files: { "src/a.ts": "a" } },
  {
    branch: "feature",
    files: { "src/with space.ts": "b", "src/ünïcode.ts": "c", "src/back\\slash.ts": "d" },
  },
  { branch: "master", files: { "src/a.ts": "a2" } },
]);
const commitOf = (revision: string) => git(directory, "rev-parse", revision).trim();

async function resolve(targetText: string) {
  const repository = await GitRepository.open(runCommand, directory);
  const target = parseTarget(targetText);
  if (target.kind !== "range") throw new Error("expected a range");
  return resolveRange(repository, target, () => {});
}

describe("range resolution", () => {
  test("a..b compares the two sides as typed", async () => {
    expect(await resolve("master..feature")).toEqual({
      base: { commit: commitOf("master"), label: "master" },
      head: { commit: commitOf("feature"), label: "feature" },
    });
  });

  test("a...b compares the merge-base against b", async () => {
    expect(await resolve("master...feature")).toEqual({
      base: { commit: commitOf("master~1"), label: "merge-base of master and feature" },
      head: { commit: commitOf("feature"), label: "feature" },
    });
  });

  test("a missing side is HEAD", async () => {
    expect((await resolve("feature..")).head).toEqual({ commit: commitOf("HEAD"), label: "HEAD" });
  });

  test("runs from a subfolder", async () => {
    const repository = await GitRepository.open(runCommand, `${directory}/src`);
    expect(repository.rootDirectory).toBe(git(directory, "rev-parse", "--show-toplevel").trim());
  });
});

describe("commit snapshot", () => {
  test("lists paths with spaces, Unicode and backslashes in UTF-8 byte order", async () => {
    const repository = await GitRepository.open(runCommand, directory);
    const files = await listCommitFiles(repository, commitOf("feature"));
    expect(files.map((file) => file.path)).toEqual([
      "src/a.ts",
      "src/back\\slash.ts",
      "src/with space.ts",
      "src/ünïcode.ts",
    ]);
    expect(files.every((file) => file.mode === "100644")).toBe(true);
  });

  test("reads object contents in one batch", async () => {
    const repository = await GitRepository.open(runCommand, directory);
    const files = await listCommitFiles(repository, commitOf("feature"));
    const contents = await readObjects(
      repository,
      files.map((file) => file.objectId),
    );
    expect(files.map((file) => contents.get(file.objectId)?.toString("utf8"))).toEqual([
      "a",
      "d",
      "b",
      "c",
    ]);
  });
});
