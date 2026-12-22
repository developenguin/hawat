import { useEffect, useMemo, useRef } from "react";
import type { FileContent, Range } from "../core/model/change-model.ts";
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
  marked?: Range | undefined;
  label: string;
}) {
  const lines = useMemo(() => {
    const all = content.text.split("\n");
    if (all.at(-1) === "") all.pop();
    return all;
  }, [content]);
  const starts = useMemo(() => lineStarts(content.text), [content]);
  const firstMarked = useRef<HTMLTableRowElement>(null);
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
              marked !== undefined && number >= marked.startLine && number <= marked.endLine;
            return (
              <tr
                key={number}
                ref={isMarked && number === marked.startLine ? firstMarked : undefined}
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
