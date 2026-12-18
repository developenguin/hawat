import { expect, test } from "vitest";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import { pairFiles } from "./pair-files.ts";

const entry = (path: string, objectId: string, mode = "100644"): SnapshotEntry => ({
  path,
  objectId,
  mode,
});

const summary = (base: SnapshotEntry[], head: SnapshotEntry[]) =>
  pairFiles(base, head).map((pair) => [
    pair.status,
    "base" in pair ? pair.base.path : undefined,
    "head" in pair ? pair.head.path : undefined,
  ]);

test("unchanged files are left out; a different id or mode is a change", () => {
  expect(
    summary(
      [entry("a", "1"), entry("b", "2"), entry("c", "3")],
      [entry("a", "1"), entry("b", "9"), entry("c", "3", "100755")],
    ),
  ).toEqual([
    ["changed", "b", "b"],
    ["changed", "c", "c"],
  ]);
});

test("a removed and a new file with the same id and mode are a rename", () => {
  expect(summary([entry("old.ts", "1")], [entry("new.ts", "1")])).toEqual([
    ["renamed", "old.ts", "new.ts"],
  ]);
});

test("the same id with another mode is a removal plus an addition", () => {
  expect(summary([entry("old", "1")], [entry("new", "1", "100755")])).toEqual([
    ["new", undefined, "new"],
    ["removed", "old", undefined],
  ]);
});

test("several candidates pair in path order, and the extra file stays new", () => {
  expect(
    summary(
      [entry("a", "1"), entry("b", "1")],
      [entry("x", "1"), entry("y", "1"), entry("z", "1")],
    ),
  ).toEqual([
    ["renamed", "a", "x"],
    ["renamed", "b", "y"],
    ["new", undefined, "z"],
  ]);
});

test("the result is sorted by head path, else base path", () => {
  expect(summary([entry("b", "1")], [entry("a", "2")])).toEqual([
    ["new", undefined, "a"],
    ["removed", "b", undefined],
  ]);
});
