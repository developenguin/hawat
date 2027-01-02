import type { ChangeModel } from "../core/model/change-model.ts";
import { around } from "./around.ts";
import type { Selected } from "./selection.ts";
import { StatusIcon } from "./status-icon.tsx";
import { marker } from "./statuses.ts";

// A side with more files than this shows these and a count of the rest (R6).
const boxes = 8;

function Side({
  title,
  paths,
  none,
  files,
  onSelect,
}: {
  title: string;
  paths: string[];
  none: string;
  files: ChangeModel["files"];
  onSelect: (id: string) => void;
}) {
  return (
    <section aria-label={title}>
      <h4>{title}</h4>
      {paths.length === 0 ? <p className="empty">{none}</p> : null}
      <ul>
        {paths.slice(0, boxes).map((path) => {
          const status = files.find((file) => file.path === path)?.status;
          const mark = status && marker(status);
          return (
            <li key={path}>
              <button
                type="button"
                className="box path"
                title={mark?.label}
                onClick={() => onSelect(path)}
              >
                {status ? <StatusIcon id={status} /> : null}
                {path}
              </button>
            </li>
          );
        })}
        {paths.length > boxes ? <li className="box more">+{paths.length - boxes} more</li> : null}
      </ul>
    </section>
  );
}

// The selected item between who uses it and what its file imports.
export function AroundGraph({
  model,
  selected,
  name,
  users,
  onSelect,
}: {
  model: ChangeModel;
  selected: Selected;
  name: string;
  users: string[] | undefined;
  onSelect: (id: string) => void;
}) {
  const sides = around(model, selected, users);
  const ofContract = selected.kind === "file" && selected.contract !== undefined;
  const { kind } = selected.kind === "file" ? selected.file : selected.neighbour;
  return (
    <section className="panel" aria-label="Around it">
      <h3>Around it</h3>
      {selected.kind === "neighbour" ? <p className="empty">Only files in this review</p> : null}
      <div className="around">
        <Side
          title="Used by"
          paths={sides.users ?? []}
          none={sides.users === undefined ? "Not tracked" : "Nothing found"}
          files={model.files}
          onSelect={onSelect}
        />
        <span aria-hidden="true">→</span>
        <span className="box current">{name}</span>
        <span aria-hidden="true">→</span>
        <Side
          title={ofContract ? "Its file imports" : "Imports"}
          paths={sides.imports}
          // Imports aren't read from other files, or from ones that couldn't be parsed.
          none={kind === "supported" ? "Nothing found" : "Not read"}
          files={model.files}
          onSelect={onSelect}
        />
      </div>
    </section>
  );
}
