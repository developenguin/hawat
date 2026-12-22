import type { ContractChange } from "../core/model/change-model.ts";
import { DiffView } from "./diff-view.tsx";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { Row } from "./row.tsx";
import type { Selected } from "./selection.ts";
import { contractMarker } from "./statuses.ts";

function ContractDetails({ contract }: { contract: ContractChange }) {
  return (
    <section aria-label="Contract">
      <ul>
        <Row
          status={contractMarker[contract.status]}
          prefix={contract.breaking ? "⚠ " : ""}
          name={contract.name}
          meta={`${contract.kind} · ${contract.breaking ? "Breaking · " : ""}`}
        />
      </ul>
      {contract.breakingReasons.length === 0 ? null : (
        <ul className="reasons">
          {[...new Set(contract.breakingReasons)].map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <dl className="forms">
        {contract.before === undefined ? null : (
          <>
            <dt>Before</dt>
            <dd>
              <code>{contract.before}</code>
            </dd>
          </>
        )}
        {contract.after === undefined ? null : (
          <>
            <dt>After</dt>
            <dd>
              <code>{contract.after}</code>
            </dd>
          </>
        )}
      </dl>
    </section>
  );
}

// What the pane shows for the selected file, or for the selected contract's lines in its file.
export function CodePane({
  selected,
  captures,
}: {
  selected: Selected | undefined;
  captures: readonly string[];
}) {
  if (selected === undefined) {
    return (
      <section className="pane" aria-label="Code">
        <h2>Code</h2>
        <p className="empty">Select a contract or a file to see its code.</p>
      </section>
    );
  }
  const { file, contract } = selected;
  const withoutContent = file.kind === "lockfile" || file.kind === "binary";
  return (
    <section className="pane" aria-label="Code">
      <h2>Code</h2>
      {contract === undefined ? null : <ContractDetails contract={contract} />}
      <ul>
        <Row
          status={file.status}
          name={
            <span className={file.status === "removed" ? "struck" : undefined}>
              {fileTitle(file)}
            </span>
          }
          meta=""
        >
          {fileNotes(file).map((note) => (
            <span key={note} className="note">
              {note}
            </span>
          ))}
        </Row>
      </ul>
      {withoutContent ? (
        <p className="empty">
          {file.kind === "lockfile" ? `+${file.lines.added} −${file.lines.removed} · ` : ""}
          Content not included in the review.
        </p>
      ) : (
        <DiffView
          file={file}
          captures={captures}
          {...(contract === undefined
            ? {}
            : {
                clip: { base: contract.base, head: contract.head },
                focus: contract.name,
              })}
        />
      )}
    </section>
  );
}
