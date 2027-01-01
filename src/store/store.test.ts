import { expect, test } from "vitest";
import { buildChangeModel } from "../core/model/build-model.ts";
import type { Target } from "../core/model/change-model.ts";
import { reviewName } from "./store.ts";

const modelOf = (target: Target) =>
  buildChangeModel({
    hawatVersion: "1.0.0",
    buildHash: "aaaaaaaaaaaa",
    target,
    files: [],
    captures: [],
    neighbours: [],
    graph: { base: [], head: [] },
    contracts: [],
  });
const base = { sha: "1234567".padEnd(40, "a"), label: "master" };
const head = { sha: "abcdef0".padEnd(40, "b"), label: "feature" };

test("names are pr-<n>, range-<base 7>-<head 7> or local, then the fingerprint", () => {
  const range = modelOf({ kind: "range", base, head, local: false });
  expect(reviewName(range)).toBe(`range-1234567-abcdef0-${range.fingerprint}`);
  const pullRequest = modelOf({
    kind: "pull-request",
    number: 42,
    title: "t",
    description: "",
    url: "u",
    base,
    head,
    local: false,
  });
  expect(reviewName(pullRequest)).toBe(`pr-42-${pullRequest.fingerprint}`);
  const local = modelOf({ kind: "local", base, head: { label: "working tree" }, local: true });
  expect(reviewName(local)).toBe(`local-${local.fingerprint}`);
});
