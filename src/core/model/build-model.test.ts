import { expect, test } from "vitest";
import { buildChangeModel, type ModelInput } from "./build-model.ts";
import type { FileChange } from "./change-model.ts";
import { modelTarget } from "./create-model.ts";

const revision = (commit: string, label: string) => ({ commit, label });

const file: FileChange = {
  path: "a.ts",
  status: "new",
  kind: "other",
  notes: [],
  lines: { added: 1, removed: 0 },
  head: { text: "a", highlights: [] },
  hunks: [],
  entities: [],
  consumers: [],
};
const input: ModelInput = {
  hawatVersion: "1.0.0",
  buildHash: "aaaaaaaaaaaa",
  captures: [],
  neighbours: [],
  graph: { base: [], head: [] },
  contracts: [],
  target: {
    kind: "range",
    base: { sha: "b".repeat(40), label: "a" },
    head: { sha: "c".repeat(40), label: "b" },
    local: false,
  },
  files: [file],
};

test("the fingerprint covers the files, the version and the build, and is stable", () => {
  const { fingerprint } = buildChangeModel(input);
  expect(buildChangeModel(input).fingerprint).toBe(fingerprint);
  const variations: ModelInput[] = [
    { ...input, files: [{ ...file, head: { text: "b", highlights: [] } }] },
    { ...input, hawatVersion: "1.0.1" },
    { ...input, buildHash: "bbbbbbbbbbbb" },
  ];
  for (const variation of variations) {
    expect(buildChangeModel(variation).fingerprint).not.toBe(fingerprint);
  }
});

test("a pull request target carries its number, title and URL", () => {
  const pullRequest = {
    number: 42,
    title: "Add cart",
    description: "",
    url: "https://github.com/a/b/pull/42",
  };
  expect(
    modelTarget({ base: revision("1", "master"), head: revision("2", "feature"), pullRequest }),
  ).toEqual({
    kind: "pull-request",
    ...pullRequest,
    base: { sha: "1", label: "master" },
    head: { sha: "2", label: "feature" },
    local: false,
  });
});
