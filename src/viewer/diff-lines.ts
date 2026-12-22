import type { FileChange, Range } from "../core/model/change-model.ts";

export type DiffLine = {
  kind: "context" | "added" | "removed";
  baseLine?: number;
  headLine?: number;
  text: string;
  // True for lines the file's hunks include; the rest are unchanged lines between hunks.
  inHunk: boolean;
};

// The lines a selected entity or contract occupies, per side.
export type Clip = { base?: Range | undefined; head?: Range | undefined };

export type DiffRow =
  | { kind: "line"; line: DiffLine }
  // `from` is the first hidden line's position in the line list, so it names the gap.
  | { kind: "gap"; from: number; count: number; changed: number };

export function textLines(text: string): string[] {
  const lines = text.split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines;
}

// Every line of the file in one list: the hunks' lines, and between and around them the
// unchanged lines read from the head text, so a hidden gap can be opened.
export function fileLines(file: FileChange): DiffLine[] {
  const headText = file.head === undefined ? undefined : textLines(file.head.text);
  const lines: DiffLine[] = [];
  let nextBase = 1;
  let nextHead = 1;
  const fillUnchanged = (untilHead: number) => {
    if (headText === undefined) return;
    for (; nextHead < untilHead; nextHead += 1, nextBase += 1) {
      lines.push({
        kind: "context",
        baseLine: nextBase,
        headLine: nextHead,
        text: headText[nextHead - 1] ?? "",
        inHunk: false,
      });
    }
  };
  for (const hunk of file.hunks) {
    if (hunk.headLines > 0) fillUnchanged(hunk.headStart);
    for (const raw of hunk.lines) {
      const text = raw.slice(1);
      if (raw.startsWith("+")) {
        lines.push({ kind: "added", headLine: nextHead, text, inHunk: true });
        nextHead += 1;
      } else if (raw.startsWith("-")) {
        lines.push({ kind: "removed", baseLine: nextBase, text, inHunk: true });
        nextBase += 1;
      } else {
        lines.push({ kind: "context", baseLine: nextBase, headLine: nextHead, text, inHunk: true });
        nextBase += 1;
        nextHead += 1;
      }
    }
  }
  if (headText !== undefined) fillUnchanged(headText.length + 1);
  return lines;
}

const within = (line: number | undefined, range: Range | undefined) =>
  line !== undefined && range !== undefined && line >= range.startLine && line <= range.endLine;

function inClip(line: DiffLine, clip: Clip): boolean {
  if (line.kind === "removed") return within(line.baseLine, clip.base);
  if (line.kind === "added") return within(line.headLine, clip.head);
  return within(line.headLine, clip.head) || within(line.baseLine, clip.base);
}

// Hunk lines are shown; with a clip, only those inside it. A clip that holds no added or removed
// line (the selection's own lines didn't change) is ignored. Changes outside a clip that does hold
// some stay folded, and their gap says how many lines changed.
export function shownLines(lines: readonly DiffLine[], clip?: Clip): boolean[] {
  const inHunks = lines.map((line) => line.inHunk);
  if (clip === undefined) return inHunks;
  const clipped = lines.map((line) => line.inHunk && inClip(line, clip));
  const touchesChange = lines.some(
    (line, index) => clipped[index] === true && line.kind !== "context",
  );
  return touchesChange ? clipped : inHunks;
}

// Hidden lines in a row become one gap; a gap the reader opened shows its lines.
export function layoutRows(
  lines: readonly DiffLine[],
  shown: readonly boolean[],
  opened: ReadonlySet<number>,
): DiffRow[] {
  const rows: DiffRow[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (line === undefined) break;
    if (shown[index] === true) {
      rows.push({ kind: "line", line });
      index += 1;
      continue;
    }
    const from = index;
    while (index < lines.length && shown[index] !== true) index += 1;
    const hidden = lines.slice(from, index);
    if (opened.has(from)) {
      for (const hiddenLine of hidden) rows.push({ kind: "line", line: hiddenLine });
    } else {
      rows.push({
        kind: "gap",
        from,
        count: hidden.length,
        changed: hidden.filter((hiddenLine) => hiddenLine.kind !== "context").length,
      });
    }
  }
  return rows;
}
