import { useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { hasText } from "./description-text.ts";
import { Description } from "./description.tsx";
import { StatusIcon } from "./status-icon.tsx";
import { type Part, summarize } from "./summary.ts";

// The summary's parts, one group for each chip: a part that starts with " · " starts the next.
function chips(parts: Part[]): Part[][] {
  const groups: Part[][] = [[]];
  for (const part of parts) {
    if (typeof part === "string" && part.startsWith(" · ")) groups.push([part.slice(3)]);
    else groups.at(-1)?.push(part);
  }
  return groups;
}

const count = (items: unknown[], name: string) =>
  `${items.length} ${name}${items.length === 1 ? "" : "s"}`;

// What the change risks, and what it is for on request, above everything else (R1, R2).
export function Intro({ model, onSelect }: { model: ChangeModel; onSelect: (id: string) => void }) {
  const { target } = model;
  const [open, setOpen] = useState(false);
  const text =
    target.kind === "pull-request" && hasText(target.description) ? target.description : undefined;
  return (
    <div className="intro">
      <div className="chips">
        <p className="summary">
          {chips(summarize(model)).map((parts, chip) => {
            const warns = typeof parts[0] === "string" && parts[0].startsWith("⚠ ");
            return (
              // eslint-disable-next-line react/no-array-index-key -- the chips never reorder
              <span key={chip} className={warns ? "chip warn" : "chip"}>
                {warns ? <StatusIcon id="breaking" /> : null}
                <span>
                  {parts.map((part, index) =>
                    typeof part === "string" ? (
                      part.replace(/^⚠ /, "")
                    ) : (
                      <button
                        // eslint-disable-next-line react/no-array-index-key -- the parts never reorder
                        key={index}
                        type="button"
                        className="link"
                        onClick={() => onSelect(part.id)}
                      >
                        {part.text}
                      </button>
                    ),
                  )}
                </span>
              </span>
            );
          })}
        </p>
        <span className="chip">
          {count(model.contracts, "contract")} · {count(model.files, "file")}
        </span>
        {text === undefined ? null : (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
            Description {open ? "▴" : "▾"}
          </button>
        )}
      </div>
      {open && text !== undefined ? <Description text={text} /> : null}
    </div>
  );
}
