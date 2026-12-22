import { useEffect, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { ChangeMap } from "./change-map.tsx";
import { CodePane } from "./code-pane.tsx";
import { ContractsList } from "./contracts-list.tsx";
import { FilesList } from "./files-list.tsx";
import { Header } from "./header.tsx";
import { Legend } from "./legend.tsx";
import { resolveSelection, type Selection } from "./selection.ts";

export function App({ model }: { model: ChangeModel }) {
  const [legendOpen, setLegendOpen] = useState(false);
  const [selection, setSelection] = useState<Selection>();
  useEffect(() => {
    document.title = `Hawat review ${model.fingerprint}`;
  }, [model.fingerprint]);
  useEffect(() => {
    if (!legendOpen) return undefined;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLegendOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [legendOpen]);
  return (
    <>
      <Header
        model={model}
        legendOpen={legendOpen}
        onToggleLegend={() => setLegendOpen((open) => !open)}
      />
      {legendOpen ? <Legend /> : null}
      <main className="panes">
        <nav className="pane" aria-label="Contracts and files">
          <ContractsList
            contracts={model.contracts}
            selection={selection}
            onSelect={setSelection}
          />
          <FilesList files={model.files} selection={selection} onSelect={setSelection} />
        </nav>
        <ChangeMap model={model} />
        <CodePane
          key={selection === undefined ? "" : JSON.stringify(selection)}
          selected={resolveSelection(model, selection)}
          captures={model.captures}
        />
      </main>
    </>
  );
}
