import { expect, test } from "vitest";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import { describeChange } from "./describe-change.ts";
import type { FilePair } from "./pair-files.ts";

const entry = (path: string, objectId: string, mode = "100644"): SnapshotEntry => ({
  path,
  objectId,
  mode,
});

function describe(pair: FilePair, contents: Record<string, string | Buffer>) {
  return describeChange(pair, (side) => Buffer.from(contents[side.objectId] ?? ""));
}

const changed = (path: string, before: string, after: string, mode = "100644") =>
  describe(
    { status: "changed", base: entry(path, "b"), head: entry(path, "h", mode) },
    { b: before, h: after },
  );

test("a changed supported file has both sides, hunks and line counts", () => {
  const change = changed("src/a.ts", "one\ntwo\nthree\n", "one\n2\nthree\nfour\n");
  expect(change).toMatchObject({
    path: "src/a.ts",
    status: "changed",
    kind: "supported",
    language: "typescript",
    notes: [],
    lines: { added: 2, removed: 1 },
    base: { text: "one\ntwo\nthree\n", highlights: [] },
    head: { text: "one\n2\nthree\nfour\n", highlights: [] },
    hunks: [
      {
        baseStart: 1,
        baseLines: 3,
        headStart: 1,
        headLines: 4,
        lines: [" one", "-two", "+2", " three", "+four"],
      },
    ],
  });
});

test("a new file has only a head and a removed file only a base", () => {
  const added = describe({ status: "new", head: entry("a.css", "h") }, { h: "x\ny" });
  expect(added).toMatchObject({
    kind: "supported",
    language: "css",
    lines: { added: 2, removed: 0 },
  });
  expect(added.base).toBeUndefined();

  const removed = describe({ status: "removed", base: entry("notes.md", "b") }, { b: "x" });
  expect(removed).toMatchObject({ kind: "other", lines: { added: 0, removed: 1 } });
  expect(removed.head).toBeUndefined();
  expect(removed.language).toBeUndefined();
});

test("the no-newline marker isn't a line of the hunk", () => {
  expect(changed("a.txt", "a", "a\n").hunks[0]?.lines).toEqual(["-a", "+a"]);
});

test("a renamed file keeps its previous path and shows no hunks", () => {
  const renamed = describe(
    { status: "renamed", base: entry("old.ts", "1"), head: entry("new.ts", "1") },
    { "1": "same" },
  );
  expect(renamed).toMatchObject({
    path: "new.ts",
    previousPath: "old.ts",
    status: "renamed",
    hunks: [],
    lines: { added: 0, removed: 0 },
  });
});

test("a lockfile has line counts but no content or hunks", () => {
  const lockfile = changed("pnpm-lock.yaml", "a\nb\n", "a\nc\nd\n");
  expect(lockfile).toMatchObject({ kind: "lockfile", lines: { added: 2, removed: 1 }, hunks: [] });
  expect(lockfile.base).toBeUndefined();
  expect(lockfile.head).toBeUndefined();
});

test("a binary file has no counts, content or hunks, and wins over lockfile", () => {
  for (const path of ["logo.png", "bun.lockb"]) {
    const binary = changed(path, "text", Buffer.from([0x00, 0x01]).toString("latin1"));
    expect(binary).toMatchObject({ kind: "binary", lines: { added: 0, removed: 0 }, hunks: [] });
    expect(binary.head).toBeUndefined();
  }
});

test("a mode change is a note, and with the same text there are no hunks", () => {
  expect(changed("run.sh", "x\n", "x\n", "100755")).toMatchObject({
    notes: ["mode 100644 → 100755"],
    hunks: [],
    lines: { added: 0, removed: 0 },
  });
});

test("line endings or a byte order mark alone are a note without hunks", () => {
  expect(changed("a.ts", "a\nb\n", "\uFEFFa\r\nb\r\n")).toMatchObject({
    notes: ["line endings or byte order mark only"],
    hunks: [],
  });
});

test("symlinks and submodules are other files whatever their name", () => {
  const link = describe(
    { status: "new", head: entry("link.ts", "h", "120000") },
    { h: "target.ts" },
  );
  expect(link).toMatchObject({ kind: "other", head: { text: "target.ts" } });
  expect(link.language).toBeUndefined();
});

test.each(["120000", "160000"])("a mode %s file is other, even with a lockfile name", (mode) => {
  const special = describe({ status: "new", head: entry("yarn.lock", "h", mode) }, { h: "target" });
  expect(special).toMatchObject({ kind: "other", head: { text: "target" } });
});

test("a file with too many edits is shown as removed and added in full", () => {
  const before = Array.from({ length: 6000 }, (_, index) => `a${index}`).join("\n");
  const after = Array.from({ length: 6000 }, (_, index) => `b${index}`).join("\n");
  const change = changed("big.txt", before, after);
  expect(change.lines).toEqual({ added: 6000, removed: 6000 });
  expect(change.hunks).toHaveLength(1);
  expect(changed("pnpm-lock.yaml", before, after).lines).toEqual({ added: 6000, removed: 6000 });
});
