import { useEffect, useRef, useState } from "react";
import { AroundGraph } from "./around-graph.tsx";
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

// The files imports are read from, as core's languageOf has them.
const readFrom = /[^/]\.(?:tsx?|jsx?|mjs|cjs|html|css)$/;

// What the reader asked to see of the code: which side, and whose when it is a consumer's.
export type Code = { tab: CodeTab | undefined; consumer: string | undefined };

type DetailProps = {
  model: ChangeModel;
  selected: Selected | undefined;
  code: Code;
  onCode: (code: Code) => void;
  onSelect: (id: string) => void;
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
  asked,
}: DetailProps & {
  selected: Selected;
  consumers: Consumer[] | undefined;
  // Counts presses on a consumer, so asking again brings its code back into view.
  asked: number;
}) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (consumer === undefined || asked < 0) return;
    const marked = section.current?.querySelector('tr[aria-current="true"]');
    if (marked) marked.scrollIntoView({ block: "center" });
    else section.current?.scrollIntoView({ block: "nearest" });
  }, [consumer, asked]);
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
  const [asked, setAsked] = useState(0);
  if (picked === undefined) {
    return (
      <section className="pane" aria-label="Detail">
        <p className="empty">Pick a contract or file.</p>
      </section>
    );
  }
  const selected = withContract(model, picked);
  const show = (consumer: Consumer) => {
    setAsked(asked + 1);
    onCode({ tab: consumer.side, consumer: consumer.path });
  };
  if (selected.kind === "neighbour") {
    return (
      <section className="pane" aria-label="Detail">
        <h2>{selected.neighbour.path}</h2>
        <ul>
          <Row status="unchanged" name={selected.neighbour.path} meta="" />
        </ul>
        <p className="empty">Unchanged in this change.</p>
        <AroundGraph
          model={model}
          selected={selected}
          name={nameOf(selected)}
          users={model.graph.head
            .filter((edge) => edge.to === selected.neighbour.path)
            .map((edge) => edge.from)}
          onSelect={props.onSelect}
        />
        <CodeSection {...props} selected={selected} consumers={undefined} asked={asked} />
      </section>
    );
  }
  const { file, contract, entity } = selected;
  // A file of a language nothing is read from can't tell who uses it; one that only failed to
  // parse is still one that can be imported.
  const ofFile = readFrom.test(file.path) || file.consumers.length > 0 ? file.consumers : undefined;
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
      <AroundGraph
        model={model}
        selected={selected}
        name={nameOf(selected)}
        users={consumers?.map((consumer) => consumer.path)}
        onSelect={props.onSelect}
      />
      {/* The code stays limited to what was picked: an entity, not the contract shown for it. */}
      <CodeSection {...props} selected={picked} consumers={consumers} asked={asked} />
    </section>
  );
}
