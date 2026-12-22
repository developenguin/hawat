import { useEffect, useMemo, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { ChangeMap, type MapFocus } from "./change-map.tsx";
import { CodePane } from "./code-pane.tsx";
import { ContractsList } from "./contracts-list.tsx";
import { FilesList } from "./files-list.tsx";
import { Header } from "./header.tsx";
import { Legend } from "./legend.tsx";
import { mapTarget, resolveSelection } from "./selection.ts";
import { formatHash, parseHash, select, setMapState, type ViewState } from "./view-state.ts";

export function App({ model }: { model: ChangeModel }) {
  const [legendOpen, setLegendOpen] = useState(false);
  const [view, setView] = useState<ViewState>(() => parseHash(model, location.hash));
  // Asks the map to centre on a node; every selection from a list or a file on the map asks again.
  const [focus, setFocus] = useState<MapFocus | undefined>(() => {
    const selected = resolveSelection(model, view.selected);
    return selected === undefined ? undefined : { node: mapTarget(selected).node, seq: 0 };
  });
  useEffect(() => {
    document.title = `Hawat review ${model.fingerprint}`;
  }, [model.fingerprint]);
  useEffect(() => {
    const hash = formatHash(view);
    if (hash !== location.hash) {
      history.replaceState(null, "", `${location.pathname}${location.search}${hash}`);
    }
  }, [view]);
  useEffect(() => {
    const follow = () => setView(parseHash(model, location.hash));
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [model]);
  useEffect(() => {
    if (!legendOpen) return undefined;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLegendOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [legendOpen]);
  const selected = useMemo(() => resolveSelection(model, view.selected), [model, view.selected]);
  const target = selected === undefined ? undefined : mapTarget(selected);
  const choose = (id: string, centre: boolean) => {
    const next = select(model, view, id);
    setView(next);
    const chosen = resolveSelection(model, next.selected);
    if (centre && chosen !== undefined) {
      setFocus((old) => ({ node: mapTarget(chosen).node, seq: (old?.seq ?? 0) + 1 }));
    }
  };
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
            selected={view.selected}
            onSelect={(id) => choose(id, true)}
          />
          <FilesList
            files={model.files}
            selected={view.selected}
            onSelect={(id) => choose(id, true)}
          />
        </nav>
        <ChangeMap
          model={model}
          state={view.map}
          onState={(map) => setView(setMapState(model, view, map))}
          highlight={{ node: target?.node, entity: target?.entity }}
          focus={focus}
          onSelect={(id) => choose(id, !id.includes("#"))}
        />
        <CodePane key={view.selected ?? ""} selected={selected} captures={model.captures} />
      </main>
    </>
  );
}
