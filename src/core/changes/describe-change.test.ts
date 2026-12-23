import { expect, test } from "vitest";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import { loadParsers } from "../parsing/parsers.ts";
import { describeChange } from "./describe-change.ts";
import type { FilePair } from "./pair-files.ts";

const parsers = await loadParsers();

const entry = (path: string, objectId: string, mode = "100644"): SnapshotEntry => ({
  path,
  objectId,
  mode,
});

function describe(pair: FilePair, contents: Record<string, string | Buffer>) {
  return describeChange(pair, (side) => Buffer.from(contents[side.objectId] ?? ""), parsers);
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
    base: { text: "one\ntwo\nthree\n" },
    head: { text: "one\n2\nthree\nfour\n" },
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
  const added = describe({ status: "new", head: entry("a.css", "h") }, { h: "a {}\nb {}" });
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

test.each(["link.ts", "yarn.lock"])("a symlink or submodule named %s is an other file", (path) => {
  for (const mode of ["120000", "160000"]) {
    const special = describe({ status: "new", head: entry(path, "h", mode) }, { h: "target" });
    expect(special).toMatchObject({ kind: "other", head: { text: "target" } });
    expect(special.language).toBeUndefined();
  }
});

const manyLines = (prefix: string) =>
  ["shared", ...Array.from({ length: 6000 }, (_, index) => `${prefix}${index}`)].join("\n");

// Giving up on 10,000 edits takes seconds, twice here: close to the default time limit.
test("a file with too many edits is shown as removed and added in full", {
  timeout: 30_000,
}, () => {
  const change = changed("big.txt", manyLines("a"), manyLines("b"));
  expect(change.lines).toEqual({ added: 6001, removed: 6001 });
  expect(change.hunks).toHaveLength(1);
  expect(changed("pnpm-lock.yaml", manyLines("a"), manyLines("b")).lines).toEqual({
    added: 6001,
    removed: 6001,
  });
});

test("line endings or a byte order mark alone are a note without hunks; notes are sorted", () => {
  expect(changed("a.ts", "a\n", "\uFEFFa\r\n", "100755")).toMatchObject({
    notes: ["line endings or byte order mark only", "mode 100644 → 100755"],
    hunks: [],
  });
});

test.each([
  ["head", "export const a = 1;\n", "export const a = ;\n"],
  ["base", "export const a = ;\n", "export const a = 1;\n"],
])(
  "Unparseable file: a syntax error at %s makes an other file with a note",
  (_side, before, after) => {
    const change = changed("src/broken.ts", before, after);
    expect(change).toMatchObject({
      kind: "other",
      parseError: true,
      hunks: [{ lines: expect.any(Array) }],
    });
    expect(change).not.toHaveProperty("language");
    expect(change.base?.highlights).toEqual([]);
    expect(change.head?.highlights).toEqual([]);
  },
);

test("a parseable supported file carries highlight triples for both sides", () => {
  const change = changed("src/a.ts", "const a = 1;\n", "const b = 2;\n");
  expect(change).not.toHaveProperty("parseError");
  expect(change.base?.highlights.length ?? 0).toBeGreaterThan(0);
  expect((change.base?.highlights.length ?? 0) % 3).toBe(0);
  expect(change.head?.highlights.length ?? 0).toBeGreaterThan(0);
  expect((change.head?.highlights.length ?? 0) % 3).toBe(0);
});

test("HTML and CSS files are parsed, highlighted and given entities", () => {
  const html = changed("index.html", '<p id="a">a</p>\n', '<p id="a">b</p>\n');
  expect(html).toMatchObject({ kind: "supported", language: "html" });
  expect(html.head?.highlights.length).toBeGreaterThan(0);
  expect(html.entities).toMatchObject([{ kind: "element", name: "#a", status: "changed" }]);
  const css = changed("a.css", ".a { color: red }\n", ".a { color: blue }\n");
  expect(css.entities).toMatchObject([{ kind: "rule", name: ".a", status: "changed" }]);
});
