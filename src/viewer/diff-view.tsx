import { useMemo, useState } from "react";
import type { FileChange } from "../core/model/change-model.ts";
import { type Clip, fileLines, layoutRows, shownLines } from "./diff-lines.ts";
import { highlightLine, lineStarts, type Segment } from "./highlight.ts";

const signs = { context: " ", added: "+", removed: "−" } as const;
const statusWords = { context: "", added: "Added", removed: "Removed" } as const;

function withOffsets(segments: readonly Segment[]) {
  let at = 0;
  return segments.map((segment) => {
    const keyed = { ...segment, at };
    at += segment.text.length;
    return keyed;
  });
}

function gapLabel(count: number, changed: number) {
  const lines = `${count} ${count === 1 ? "line" : "lines"}`;
  return changed === 0 ? `${lines} unchanged` : `${lines}, ${changed} changed`;
}

// The file's changes as one column of lines with the old and new line numbers beside it.
// Lines the changes don't touch are folded into gaps that open on a click.
export function DiffView({
  file,
  captures,
  clip,
  focus,
}: {
  file: FileChange;
  captures: readonly string[];
  clip?: Clip;
  // Names what the clip is about, for the note above the lines.
  focus?: string;
}) {
  const lines = useMemo(() => fileLines(file), [file]);
  const startsOf = useMemo(
    () => ({
      base: file.base === undefined ? [] : lineStarts(file.base.text),
      head: file.head === undefined ? [] : lineStarts(file.head.text),
    }),
    [file],
  );
  const [opened, setOpened] = useState<ReadonlySet<number>>(new Set());
  const shown = shownLines(lines, clip);
  const rows = layoutRows(lines, shown, opened);
  const clipped = shown.some((isShown, index) => isShown !== lines[index]?.inHunk);
  if (file.hunks.length === 0) return <p className="empty">No lines changed.</p>;
  return (
    <>
      {clipped && focus !== undefined ? (
        <p className="empty">Only the lines of {focus} are shown. The other lines are folded.</p>
      ) : null}
      <div className="diff-scroll">
        <table className="diff" aria-label={`Changes in ${file.path}`}>
          <tbody>
            {rows.map((row) => {
              if (row.kind === "gap") {
                return (
                  <tr key={`gap-${row.from}`} className="diff-gap">
                    <td colSpan={4}>
                      <button
                        type="button"
                        onClick={() => setOpened((current) => new Set(current).add(row.from))}
                      >
                        <span aria-hidden="true">▸ </span>
                        {gapLabel(row.count, row.changed)}
                      </button>
                    </td>
                  </tr>
                );
              }
              const { line } = row;
              const side = line.kind === "removed" ? "base" : "head";
              const content = side === "base" ? file.base : file.head;
              const number = side === "base" ? line.baseLine : line.headLine;
              const segments =
                content === undefined || number === undefined
                  ? [{ text: line.text }]
                  : highlightLine(line.text, startsOf[side], number, content.highlights, captures);
              return (
                <tr
                  key={`${line.baseLine ?? "-"}:${line.headLine ?? "-"}`}
                  className={`diff-line diff-${line.kind}`}
                >
                  <td className="diff-number">{line.baseLine}</td>
                  <td className="diff-number">{line.headLine}</td>
                  <td className="diff-sign">
                    <span aria-hidden="true">{signs[line.kind]}</span>
                    <span className="visually-hidden">{statusWords[line.kind]}</span>
                  </td>
                  <td className="diff-code">
                    {withOffsets(segments).map((segment) => (
                      <span
                        key={segment.at}
                        className={
                          segment.category === undefined ? undefined : `syn-${segment.category}`
                        }
                      >
                        {segment.text}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
