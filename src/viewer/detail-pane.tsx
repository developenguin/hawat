import { type ReactNode, useEffect, useRef, useState } from "react";
import { AroundGraph } from "./around-graph.tsx";
import type { ChangeModel, Consumer, ContractChange } from "../core/model/change-model.ts";
import type { CodeTab } from "./code-tabs.ts";
import { CodeView } from "./code-view.tsx";
import { ConsumersList } from "./consumers-list.tsx";
import { orderContracts } from "./contract-order.ts";
import { fileNotes, fileTitle } from "./file-notes.ts";
import { type FormLine, formLines } from "./format-form.ts";
import { resolveSelection, type Selected } from "./selection.ts";
import { StatusIcon } from "./status-icon.tsx";
import { contractMarker, type MarkerId, marker } from "./statuses.ts";

// What is selected, set apart from everything about it, and kept in view.
function ItemHeader({
  status,
  breaking = false,
  name,
  meta,
  path,
  notes,
  children,
}: {
  status: MarkerId;
  breaking?: boolean;
  name: string;
  meta: string;
  path?: string;
  notes: string[];
  children?: ReactNode;
}) {
  const { label } = marker(status);
  const header = useRef<HTMLElement>(null);
  // The code's tabs stay too, right under this header, whatever its height.
  useEffect(() => {
    const element = header.current;
    if (element === null) return undefined;
    const observer = new ResizeObserver(() =>
      element.parentElement?.style.setProperty("--header-height", `${element.offsetHeight}px`),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <header className="item-header" ref={header}>
      <StatusIcon id={status} />
      <div>
        <h2 className={status === "removed" ? "struck" : undefined}>{name}</h2>
        <p className="meta">
          {meta}
          {label}
          {path === undefined ? null : (
            <>
              {" · "}
              <span className="path">{path}</span>
            </>
          )}
        </p>
        {notes.map((note) => (
          <p key={note} className="note">
            {note}
          </p>
        ))}
      </div>
      {breaking ? <span className="tag">Breaking</span> : null}
      <span className="actions">{children}</span>
    </header>
  );
}

// A form's lines; those the other side doesn't have are tinted and signed.
function Form({ lines, mark }: { lines: FormLine[]; mark: string }) {
  return (
    <code>
      {lines.map(({ text, changed }, index) => (
        <span
          // eslint-disable-next-line react/no-array-index-key -- a form's lines never reorder
          key={index}
          className={changed ? `line ${mark}` : "line"}
        >
          {text}
          {"\n"}
        </span>
      ))}
    </code>
  );
}

function WhatChanged({ contract }: { contract: ContractChange }) {
  const { before, after } = contract;
  const lines = formLines(before, after);
  return (
    <section className="panel" aria-label="Contract">
      <h3>What changed</h3>
      <span className="visually-hidden">{contract.name}</span>
      {[...new Set(contract.breakingReasons)].map((reason) => (
        <p key={reason} className="reason">
          {reason}
        </p>
      ))}
      <dl className="forms">
        {before === undefined ? null : (
          <div>
            <dt>Before</dt>
            <dd>
              <Form lines={lines.before} mark="line-removed" />
            </dd>
          </div>
        )}
        {after === undefined ? null : (
          <div>
            <dt>After</dt>
            <dd>
              <Form lines={lines.after} mark="line-added" />
            </dd>
          </div>
        )}
      </dl>
    </section>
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
  const open = tab !== undefined;
  useEffect(() => {
    if (open && consumer === undefined) section.current?.scrollIntoView({ block: "nearest" });
  }, [open, consumer]);
  useEffect(() => {
    if (consumer === undefined || asked < 0) return;
    const marked = section.current?.querySelector('tr[aria-current="true"]');
    if (marked) marked.scrollIntoView({ block: "center" });
    else section.current?.scrollIntoView({ block: "nearest" });
  }, [consumer, asked]);
  const other = resolveSelection(model, consumer);
  const lines = consumers?.find((candidate) => candidate.path === consumer);
  if (tab === undefined) return null;
  return (
    <section className="panel" aria-label="Code" ref={section}>
      <h3>Code</h3>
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
  const showCode =
    props.code.tab === undefined ? (
      <button type="button" onClick={() => onCode({ tab: "diff", consumer: undefined })}>
        {selected.kind === "neighbour" ? "Show file" : "Show diff"}
      </button>
    ) : null;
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
        >
          {showCode}
        </ItemHeader>
        <div className="split">
          <div>
            <CodeSection {...props} selected={selected} consumers={undefined} asked={asked} />
          </div>
          <div>
            <AroundGraph
              model={model}
              selected={selected}
              name={nameOf(selected)}
              users={undefined}
              onSelect={props.onSelect}
            />
          </div>
        </div>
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
          status={entity?.status ?? file.status}
          name={entity === undefined ? fileTitle(file) : entity.name}
          meta={entity === undefined ? "file · " : `${entity.kind} · `}
          {...(entity === undefined ? {} : { path: fileTitle(file) })}
          notes={fileNotes(file)}
        >
          {showCode}
        </ItemHeader>
      ) : (
        <ItemHeader
          status={contractMarker[contract.status]}
          breaking={contract.breaking}
          name={contract.name}
          meta={`${contract.kind} · `}
          path={fileTitle(file)}
          notes={fileNotes(file)}
        >
          {showCode}
        </ItemHeader>
      )}
      <div className="split">
        <div>
          {contract === undefined ? null : <WhatChanged contract={contract} />}
          {/* The code stays limited to what was picked: an entity, not the contract shown for it. */}
          <CodeSection {...props} selected={picked} consumers={consumers} asked={asked} />
        </div>
        <div>
          <ConsumersList consumers={consumers} onShow={show} />
          <AroundGraph
            model={model}
            selected={selected}
            name={nameOf(selected)}
            users={consumers?.map((consumer) => consumer.path)}
            onSelect={props.onSelect}
          />
        </div>
      </div>
    </section>
  );
}
