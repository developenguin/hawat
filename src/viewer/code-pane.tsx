import type { ContractChange, EntityChange } from "../core/model/change-model.ts";
import { type CodeTab, shownTab, tabContent } from "./code-tabs.ts";
import { DiffView } from "./diff-view.tsx";
import { FileView } from "./file-view.tsx";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { Row } from "./row.tsx";
import type { Selected } from "./selection.ts";
import { contractMarker } from "./statuses.ts";
import { TabBar } from "./tab-bar.tsx";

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

const entityMarker = { new: "new", changed: "changed", removed: "removed" } as const;

function EntityDetails({ entity }: { entity: EntityChange }) {
  return (
    <ul>
      <Row status={entityMarker[entity.status]} name={entity.name} meta={`${entity.kind} · `} />
    </ul>
  );
}

// What the pane shows for the selection: a file's diff, the diff clipped to the selected contract
// or entity, either side of the file in full, or, for an unchanged neighbour, its content at head.
export function CodePane({
  selected,
  tab,
  onTab,
  captures,
}: {
  selected: Selected | undefined;
  tab: CodeTab;
  onTab: (tab: CodeTab) => void;
  captures: readonly string[];
}) {
  if (selected === undefined) {
    return (
      <section className="pane" aria-label="Code">
        <h2>Code</h2>
        <p className="empty">Select a contract, a file or something on the map to see its code.</p>
      </section>
    );
  }
  const shown = shownTab(selected, tab);
  const content = shown === "base" || shown === "head" ? tabContent(selected, shown) : undefined;
  if (selected.kind === "neighbour") {
    return (
      <section className="pane" aria-label="Code">
        <h2>Code</h2>
        <ul>
          <Row status="unchanged" name={selected.neighbour.path} meta="" />
        </ul>
        <TabBar selected={selected} shown={shown} onTab={onTab} />
        <p className="empty">Unchanged in this change.</p>
        {content === undefined ? (
          <p className="empty">Content not included in the review.</p>
        ) : (
          <FileView
            content={content}
            captures={captures}
            label={`${selected.neighbour.path} in full`}
          />
        )}
      </section>
    );
  }
  const { file, contract, entity } = selected;
  const range = contract ?? entity;
  return (
    <section className="pane" aria-label="Code">
      <h2>Code</h2>
      {contract === undefined ? null : <ContractDetails contract={contract} />}
      {contract === undefined && entity !== undefined ? <EntityDetails entity={entity} /> : null}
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
      <TabBar selected={selected} shown={shown} onTab={onTab} />
      {shown === undefined ? (
        <p className="empty">
          {file.kind === "lockfile" ? `+${file.lines.added} −${file.lines.removed} · ` : ""}
          Content not included in the review.
        </p>
      ) : content === undefined ? (
        <DiffView
          file={file}
          captures={captures}
          clipOf={contract === undefined ? "entity" : "contract"}
          {...(range === undefined ? {} : { clip: { base: range.base, head: range.head } })}
        />
      ) : (
        <FileView
          key={shown}
          content={content}
          captures={captures}
          marked={shown === "base" ? range?.base : range?.head}
          label={`${file.path} at ${shown}`}
        />
      )}
    </section>
  );
}
