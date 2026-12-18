import { structuredPatch } from "diff";
import type { FileChange, FileContent, Hunk } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import { decodeText, splitLines } from "../snapshot/decode.ts";
import { isLockfile, isSpecialMode, languageOf } from "./classify.ts";
import type { FilePair } from "./pair-files.ts";

type Side = { entry: SnapshotEntry; bytes: Buffer; text: string | undefined };

export function describeChange(
  pair: FilePair,
  readBytes: (entry: SnapshotEntry) => Buffer,
): FileChange {
  const read = (entry: SnapshotEntry | undefined): Side | undefined => {
    if (entry === undefined) return undefined;
    const bytes = readBytes(entry);
    return { entry, bytes, text: decodeText(bytes) };
  };
  const base = read("base" in pair ? pair.base : undefined);
  const head = read("head" in pair ? pair.head : undefined);
  const sides = [base, head].filter((side) => side !== undefined);
  const path = pair.status === "removed" ? pair.base.path : pair.head.path;

  const binary = sides.some((side) => side.text === undefined);
  const special = sides.some((side) => isSpecialMode(side.entry.mode));
  const language = languageOf(path);
  const kind = binary
    ? "binary"
    : special
      ? "other"
      : isLockfile(path)
        ? "lockfile"
        : language === undefined
          ? "other"
          : "supported";

  const notes: string[] = [];
  if (base && head && base.entry.mode !== head.entry.mode) {
    notes.push(`mode ${base.entry.mode} → ${head.entry.mode}`);
  }
  const hunks = binary ? [] : lineHunks(base?.text ?? "", head?.text ?? "");
  const sameText = base?.text === head?.text;
  if (base && head && !binary && sameText && !base.bytes.equals(head.bytes)) {
    notes.push("line endings or byte order mark only");
  }

  const hasContent = kind === "supported" || kind === "other";
  const baseContent = hasContent ? contentOf(base) : undefined;
  const headContent = hasContent ? contentOf(head) : undefined;
  return {
    path,
    ...(pair.status === "renamed" && { previousPath: pair.base.path }),
    status: pair.status,
    kind,
    ...(kind === "supported" && language !== undefined && { language }),
    notes: notes.toSorted(compareUtf8),
    lines: countChangedLines(hunks),
    ...(baseContent && { base: baseContent }),
    ...(headContent && { head: headContent }),
    hunks: hasContent ? hunks : [],
    entities: [],
  };
}

function contentOf(side: Side | undefined): FileContent | undefined {
  return side?.text === undefined ? undefined : { text: side.text, highlights: [] };
}

// jsdiff's cost grows with the square of the edit count; a file past this limit (a regenerated
// lockfile, a generated bundle) is shown as removed and added in full rather than diffed.
const maxEditLength = 10_000;

function lineHunks(baseText: string, headText: string): Hunk[] {
  if (baseText === headText) return [];
  const patch = structuredPatch("", "", baseText, headText, undefined, undefined, {
    context: 3,
    maxEditLength,
  });
  if (patch === undefined) return [replacementHunk(baseText, headText)];
  return patch.hunks.map((hunk) => ({
    baseStart: hunk.oldStart,
    baseLines: hunk.oldLines,
    headStart: hunk.newStart,
    headLines: hunk.newLines,
    lines: hunk.lines.filter((line) => !line.startsWith("\\")),
  }));
}

function replacementHunk(baseText: string, headText: string): Hunk {
  const baseLines = splitLines(baseText);
  const headLines = splitLines(headText);
  return {
    baseStart: baseLines.length === 0 ? 0 : 1,
    baseLines: baseLines.length,
    headStart: headLines.length === 0 ? 0 : 1,
    headLines: headLines.length,
    lines: [...baseLines.map((line) => `-${line}`), ...headLines.map((line) => `+${line}`)],
  };
}

function countChangedLines(hunks: readonly Hunk[]): { added: number; removed: number } {
  const lines = hunks.flatMap((hunk) => hunk.lines);
  return {
    added: lines.filter((line) => line.startsWith("+")).length,
    removed: lines.filter((line) => line.startsWith("-")).length,
  };
}
