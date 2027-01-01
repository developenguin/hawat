import { useEffect, useMemo, useRef } from "react";
import type { FileContent, Range } from "../core/model/change-model.ts";
import { textLines } from "./diff-lines.ts";
import { highlightLine, lineStarts } from "./highlight.ts";
import { Highlighted } from "./highlighted.tsx";

// The whole file at one side, with the lines of the selected contract or entity marked and
// brought into view.
export function FileView({
  content,
  captures,
  marked,
  label,
}: {
  content: FileContent;
  captures: readonly string[];
  marked?: Range[] | undefined;
  label: string;
}) {
  const lines = useMemo(() => textLines(content.text), [content]);
  const starts = useMemo(() => lineStarts(content.text), [content]);
  const firstMarked = useRef<HTMLTableRowElement>(null);
  const firstLine = marked?.[0]?.startLine;
  useEffect(() => {
    firstMarked.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <div className="diff-scroll">
      <table className="diff" aria-label={label}>
        <tbody>
          {lines.map((text, index) => {
            const number = index + 1;
            const isMarked =
              marked?.some((range) => number >= range.startLine && number <= range.endLine) ??
              false;
            return (
              <tr
                key={number}
                ref={number === firstLine ? firstMarked : undefined}
                className={`diff-line diff-context${isMarked ? " diff-marked" : ""}`}
                aria-current={isMarked ? "true" : undefined}
              >
                <td className="diff-number">{number}</td>
                <td className="diff-code">
                  <Highlighted
                    segments={highlightLine(text, starts, number, content.highlights, captures)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
