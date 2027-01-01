import { useState } from "react";
import type { Consumer } from "../core/model/change-model.ts";

// Longer lists start with this many (R5).
const first = 10;

// Who uses the selected item, those left unchanged first (the model's order).
export function ConsumersList({
  consumers,
  onShow,
}: {
  // Undefined: not tracked for this kind.
  consumers: Consumer[] | undefined;
  onShow: (consumer: Consumer) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? consumers : consumers?.slice(0, first);
  return (
    <section className="panel" aria-label="Consumers">
      <h3>Consumers{consumers === undefined ? "" : ` · ${consumers.length}`}</h3>
      {shown === undefined ? (
        <p className="empty">Consumers are not tracked for this kind</p>
      ) : shown.length === 0 ? (
        <p className="empty">No consumers found in this repository</p>
      ) : (
        <ul>
          {shown.map((consumer) => (
            <li key={consumer.path} className="consumer">
              <span className="path">{consumer.path}</span>
              <span className={consumer.changed ? "meta" : "tag"}>
                {consumer.changed ? "changed" : "not changed"}
              </span>
              <button
                type="button"
                aria-label={`Show import in ${consumer.path}`}
                onClick={() => onShow(consumer)}
              >
                Show import
              </button>
            </li>
          ))}
        </ul>
      )}
      {consumers !== undefined && shown !== undefined && shown.length < consumers.length ? (
        <button type="button" onClick={() => setAll(true)}>
          Show all {consumers.length}
        </button>
      ) : null}
    </section>
  );
}
