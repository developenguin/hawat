import type { ChangeModel } from "../core/model/change-model.ts";
import { hasText } from "./description-text.ts";
import { Description } from "./description.tsx";
import { summarize } from "./summary.ts";

// What the change is for and what it risks, above everything else (R1, R2).
export function Intro({ model, onSelect }: { model: ChangeModel; onSelect: (id: string) => void }) {
  const { target } = model;
  return (
    <div className="intro">
      {target.kind === "pull-request" && hasText(target.description) ? (
        <Description text={target.description} />
      ) : null}
      <p className="summary">
        {summarize(model).map((part, index) =>
          typeof part === "string" ? (
            part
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
      </p>
    </div>
  );
}
