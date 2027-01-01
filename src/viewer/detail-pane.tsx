import { useEffect, useRef } from "react";
import type {
  ChangeModel,
  Consumer,
  ContractChange,
  EntityChange,
} from "../core/model/change-model.ts";
import type { CodeTab } from "./code-tabs.ts";
import { CodeView } from "./code-view.tsx";
import { ConsumersList } from "./consumers-list.tsx";
import { orderContracts } from "./contract-order.ts";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { Row } from "./row.tsx";
import { resolveSelection, type Selected } from "./selection.ts";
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

const entityMarker = { new: "new", changed: "changed", removed: "removed" } as const;

function EntityDetails({ entity }: { entity: EntityChange }) {
  return (
    <ul>
      <Row status={entityMarker[entity.status]} name={entity.name} meta={`${entity.kind} · `} />
    </ul>
  );
}

// What the reader asked to see of the code: which side, and whose when it is a consumer's.
export type Code = { tab: CodeTab | undefined; consumer: string | undefined };

type DetailProps = {
  model: ChangeModel;
  selected: Selected | undefined;
  code: Code;
  onCode: (code: Code) => void;
};

const closed: Code = { tab: undefined, consumer: undefined };

// An entity shows the first of its contracts, if it has one.
function withContract(model: ChangeModel, selected: Selected): Selected {
  if (selected.kind !== "file" || selected.contract !== undefined) return selected;
  const { entity } = selected;
  if (entity === undefined) return selected;
  const { breaking, other } = orderContracts(model.contracts);
  const contract = [...breaking, ...other].find((candidate) => candidate.entityId === entity.id);
  return contract === undefined ? selected : { ...selected, contract };
}

const nameOf = (selected: Selected) => {
  if (selected.kind === "neighbour") return selected.neighbour.path;
  return selected.contract?.name ?? selected.entity?.name ?? selected.file.path;
};

// Code shows only when asked for (R7): the item's own, or a consumer's with its import lines.
function CodeSection({
  model,
  selected,
  consumers,
  code: { tab, consumer },
  onCode,
}: DetailProps & { selected: Selected; consumers: Consumer[] | undefined }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (consumer !== undefined) section.current?.scrollIntoView({ block: "nearest" });
  }, [consumer]);
  const other = resolveSelection(model, consumer);
  const lines = consumers?.find((candidate) => candidate.path === consumer);
  return (
    <section aria-label="Code" ref={section}>
      {tab === undefined ? (
        <button type="button" onClick={() => onCode({ tab: "diff", consumer: undefined })}>
          Show code
        </button>
      ) : (
        <>
          <div className="code-heading">
            <button type="button" onClick={() => onCode(closed)}>
              Hide code
            </button>
            {other === undefined ? null : (
              <>
                <button
                  type="button"
                  className="link"
                  onClick={() => onCode({ tab: "diff", consumer: undefined })}
                >
                  ← Back to {nameOf(selected)}
                </button>
                <span className="path">{consumer}</span>
              </>
            )}
          </div>
          <CodeView
            key={consumer ?? ""}
            selected={other ?? selected}
            tab={tab}
            onTab={(next) => onCode({ tab: next, consumer })}
            captures={model.captures}
            marked={lines && { [lines.side]: lines.lines }}
          />
        </>
      )}
    </section>
  );
}

// Everything about the selected item: what changed in it, who uses it, and its code on request.
export function DetailPane(props: DetailProps) {
  const { model, selected: picked, onCode } = props;
  if (picked === undefined) {
    return (
      <section className="pane" aria-label="Detail">
        <p className="empty">Pick a contract or file.</p>
      </section>
    );
  }
  const selected = withContract(model, picked);
  const show = (consumer: Consumer) => onCode({ tab: consumer.side, consumer: consumer.path });
  if (selected.kind === "neighbour") {
    return (
      <section className="pane" aria-label="Detail">
        <h2>{selected.neighbour.path}</h2>
        <ul>
          <Row status="unchanged" name={selected.neighbour.path} meta="" />
        </ul>
        <p className="empty">Unchanged in this change.</p>
        <CodeSection {...props} selected={selected} consumers={undefined} />
      </section>
    );
  }
  const { file, contract, entity } = selected;
  // A file of a kind nothing is read from can't tell who uses it.
  const ofFile =
    file.kind === "supported" || file.consumers.length > 0 ? file.consumers : undefined;
  const consumers = contract === undefined ? ofFile : contract.consumers;
  return (
    <section className="pane" aria-label="Detail">
      <h2>{contract === undefined ? fileTitle(file) : `${contract.name} · ${file.path}`}</h2>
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
      <ConsumersList consumers={consumers} onShow={show} />
      {/* The code stays limited to what was picked: an entity, not the contract shown for it. */}
      <CodeSection {...props} selected={picked} consumers={consumers} />
    </section>
  );
}
