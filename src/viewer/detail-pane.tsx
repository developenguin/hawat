import { useEffect, useRef, useState } from "react";
import { AroundGraph } from "./around-graph.tsx";
import type { ChangeModel, Consumer, ContractChange } from "../core/model/change-model.ts";
import type { CodeTab } from "./code-tabs.ts";
import { CodeView } from "./code-view.tsx";
import { ConsumersList } from "./consumers-list.tsx";
import { orderContracts } from "./contract-order.ts";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { formatForm } from "./format-form.ts";
import { resolveSelection, type Selected } from "./selection.ts";
import { StatusIcon } from "./status-icon.tsx";
import { contractMarker, type MarkerId, marker } from "./statuses.ts";

// What is selected, set apart from everything about it: its name, its state and where it lives.
function ItemHeader({
  status,
  breaking = false,
  name,
  meta,
  path,
  notes,
}: {
  status: MarkerId;
  breaking?: boolean;
  name: string;
  meta: string;
  path?: string;
  notes: string[];
}) {
  const { label } = marker(status);
  return (
    <header className={`item-header status-${status}`}>
      <h2>
        {breaking ? <StatusIcon id="breaking" /> : null}
        <StatusIcon id={status} />
        <span className={status === "removed" ? "struck" : undefined}>{name}</span>
      </h2>
      <p className="meta">
        {meta}
        {label}
      </p>
      {path === undefined ? null : <p className="path">{path}</p>}
      {notes.map((note) => (
        <p key={note} className="note">
          {note}
        </p>
      ))}
    </header>
  );
}

function ContractForms({ contract }: { contract: ContractChange }) {
  return (
    <>
      {contract.breakingReasons.length === 0 ? null : (
        <ul className="reasons">
          {[...new Set(contract.breakingReasons)].map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      <dl className="forms">
        {[
          ["Before", contract.before],
          ["After", contract.after],
        ].map(([side, form]) =>
          form === undefined ? null : (
            <div key={side}>
              <dt>{side}</dt>
              <dd>
                <code>{formatForm(form)}</code>
              </dd>
            </div>
          ),
        )}
      </dl>
    </>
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
      <h3>Code</h3>
      {tab === undefined ? (
        <button type="button" onClick={() => onCode({ tab: "diff", consumer: undefined })}>
          {selected.kind === "neighbour" ? "Show file" : "Show diff"}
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
        <ItemHeader
          status="unchanged"
          name={selected.neighbour.path}
          meta=""
          notes={["Unchanged in this change."]}
        />
        <AroundGraph
          model={model}
          selected={selected}
          name={nameOf(selected)}
          users={undefined}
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
      {contract === undefined ? (
        <ItemHeader
          status={file.status}
          name={entity === undefined ? fileTitle(file) : entity.name}
          meta={entity === undefined ? "file · " : `${entity.kind} · `}
          {...(entity === undefined ? {} : { path: fileTitle(file) })}
          notes={fileNotes(file)}
        />
      ) : (
        <section aria-label="Contract">
          <ItemHeader
            status={contractMarker[contract.status]}
            breaking={contract.breaking}
            name={contract.name}
            meta={`${contract.kind} · ${contract.breaking ? "Breaking · " : ""}`}
            path={fileTitle(file)}
            notes={fileNotes(file)}
          />
          <ContractForms contract={contract} />
        </section>
      )}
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
