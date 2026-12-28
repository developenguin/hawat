import { expect, test } from "vitest";
import type { FileChange, Hunk } from "../core/model/change-model.ts";
import { type DiffLine, fileLines, layoutRows, shownLines } from "./diff-lines.ts";

const numbered = (count: number) =>
  Array.from({ length: count }, (_, index) => `line ${index + 1}\n`).join("");

// Line 10 of 20 changes, and line 18 is removed; the hunks carry three lines of context.
const changed: FileChange = {
  path: "src/a.ts",
  status: "changed",
  kind: "supported",
  notes: [],
  lines: { added: 1, removed: 2 },
  head: {
    text: numbered(20).replace("line 10\n", "ten\n").replace("line 18\n", ""),
    highlights: [],
  },
  hunks: [
    {
      baseStart: 7,
      baseLines: 7,
      headStart: 7,
      headLines: 7,
      lines: [
        " line 7",
        " line 8",
        " line 9",
        "-line 10",
        "+ten",
        " line 11",
        " line 12",
        " line 13",
      ],
    },
    {
      baseStart: 15,
      baseLines: 6,
      headStart: 15,
      headLines: 5,
      lines: [" line 15", " line 16", " line 17", "-line 18", " line 19", " line 20"],
    },
  ],
  entities: [],
  consumers: [],
};

const describe = (line: DiffLine) =>
  `${line.kind[0]} ${line.baseLine ?? "-"}/${line.headLine ?? "-"} ${line.text}`;

test("every line of the file is listed once, with its line numbers on both sides", () => {
  const lines = fileLines(changed);
  expect(lines.map((line) => line.headLine ?? 0).filter((n) => n > 0)).toEqual(
    Array.from({ length: 19 }, (_, index) => index + 1),
  );
  expect(lines.map((line) => line.baseLine ?? 0).filter((n) => n > 0)).toEqual(
    Array.from({ length: 20 }, (_, index) => index + 1),
  );
  expect(lines.filter((line) => line.kind !== "context").map(describe)).toEqual([
    "r 10/- line 10",
    "a -/10 ten",
    "r 18/- line 18",
  ]);
  // After the removed line, base numbers run one ahead of head numbers.
  expect(lines.at(-1)).toMatchObject({ baseLine: 20, headLine: 19, text: "line 20" });
});

test("lines outside the hunks are hidden as gaps that can be opened", () => {
  const lines = fileLines(changed);
  const rows = layoutRows(lines, shownLines(lines), new Set());
  const gaps = rows.flatMap((row) => (row.kind === "gap" ? [row] : []));
  expect(gaps.map(({ count, changed: touched }) => [count, touched])).toEqual([
    [6, 0],
    [1, 0],
  ]);
  const opened = layoutRows(lines, shownLines(lines), new Set([gaps[0]?.from ?? -1]));
  expect(opened.filter((row) => row.kind === "gap")).toHaveLength(1);
  expect(opened.filter((row) => row.kind === "line")).toHaveLength(
    rows.filter((row) => row.kind === "line").length + 6,
  );
});

test("a clip shows only the lines inside its ranges and counts the changes it hides", () => {
  const lines = fileLines(changed);
  const rows = layoutRows(
    lines,
    shownLines(lines, { base: { startLine: 9, endLine: 11 }, head: { startLine: 9, endLine: 11 } }),
    new Set(),
  );
  const shown = rows.flatMap((row) => (row.kind === "line" ? [describe(row.line)] : []));
  expect(shown).toEqual(["c 9/9 line 9", "r 10/- line 10", "a -/10 ten", "c 11/11 line 11"]);
  const last = rows.at(-1);
  expect(last).toMatchObject({ kind: "gap", changed: 1 });
});

test("a clip that matches no changed line is ignored", () => {
  const lines = fileLines(changed);
  const clip = { base: { startLine: 1, endLine: 2 }, head: { startLine: 1, endLine: 2 } };
  expect(shownLines(lines, clip)).toEqual(shownLines(lines));
});

const hunk = (lines: string[], side: "base" | "head"): Hunk => ({
  baseStart: 1,
  baseLines: side === "base" ? lines.length : 0,
  headStart: 1,
  headLines: side === "head" ? lines.length : 0,
  lines,
});

test("a clip that holds only unchanged lines is ignored too", () => {
  const lines = fileLines(changed);
  const clip = { base: { startLine: 7, endLine: 9 }, head: { startLine: 7, endLine: 9 } };
  expect(shownLines(lines, clip)).toEqual(shownLines(lines));
});

test("a new file is all added lines, a removed file all removed lines", () => {
  const added = fileLines({
    ...changed,
    status: "new",
    head: { text: "a\nb\n", highlights: [] },
    hunks: [hunk(["+a", "+b"], "head")],
  });
  expect(added.map(describe)).toEqual(["a -/1 a", "a -/2 b"]);
  const { head: _head, ...withoutHead } = changed;
  const removed = fileLines({
    ...withoutHead,
    status: "removed",
    base: { text: "a\nb\n", highlights: [] },
    hunks: [hunk(["-a", "-b"], "base")],
  });
  expect(removed.map(describe)).toEqual(["r 1/- a", "r 2/- b"]);
});

test("a file with no hunks has nothing to show", () => {
  const lines = fileLines({ ...changed, hunks: [] });
  expect(layoutRows(lines, shownLines(lines), new Set()).map((row) => row.kind)).toEqual(["gap"]);
});
