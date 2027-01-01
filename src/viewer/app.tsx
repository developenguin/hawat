import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { ChangeMap, type MapFocus } from "./change-map.tsx";
import { CodePane } from "./code-pane.tsx";
import { ContractsList } from "./contracts-list.tsx";
import { FilesList } from "./files-list.tsx";
import { Header } from "./header.tsx";
import { Intro } from "./intro.tsx";
import { Legend } from "./legend.tsx";
import { mapTarget, resolveSelection } from "./selection.ts";
import { usePaneWidths } from "./use-pane-widths.ts";
import { formatHash, parseHash, select, setMapState, type ViewState } from "./view-state.ts";

// A request to centre the map on what is selected; a new one every time.
function focusOn(
  model: ChangeModel,
  id: string | undefined,
  old: MapFocus | undefined,
): MapFocus | undefined {
  const selected = resolveSelection(model, id);
  return selected === undefined
    ? undefined
    : { node: mapTarget(selected).node, seq: (old?.seq ?? -1) + 1 };
}

export function App({ model }: { model: ChangeModel }) {
  const [legendOpen, setLegendOpen] = useState(false);
  const panes = useRef<HTMLElement>(null);
  const resize = usePaneWidths(panes);
  const [view, setView] = useState<ViewState>(() => parseHash(model, location.hash));
  // Asks the map to centre on a node; every selection from a list or a file on the map asks again.
  const [focus, setFocus] = useState<MapFocus | undefined>(() =>
    focusOn(model, view.selected, undefined),
  );
  useEffect(() => {
    document.title = `Hawat review ${model.fingerprint}`;
  }, [model.fingerprint]);
  useEffect(() => {
    const hash = formatHash(view);
    if (hash !== location.hash) {
      try {
        history.replaceState(null, "", `${location.pathname}${location.search}${hash}`);
      } catch {
        // Some places showing the file (a sandboxed preview) refuse: the link just stays behind.
      }
    }
  }, [view]);
  useEffect(() => {
    const follow = () => {
      const next = parseHash(model, location.hash);
      setView(next);
      setFocus((old) => focusOn(model, next.selected, old) ?? old);
    };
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
  // `fromMap`: picked on the map, where an entity is picked without moving the map.
  const choose = (id: string, fromMap: boolean) => {
    const next = select(model, view, id);
    setView(next);
    const picked = resolveSelection(model, id);
    const pickedEntity =
      picked?.kind === "file" && picked.entity !== undefined && picked.contract === undefined;
    if (!(fromMap && pickedEntity)) setFocus((old) => focusOn(model, next.selected, old) ?? old);
  };
  return (
    <>
      <Header
        model={model}
        legendOpen={legendOpen}
        onToggleLegend={() => setLegendOpen((open) => !open)}
      />
      {legendOpen ? <Legend /> : null}
      <Intro model={model} />
      <main className="panes" ref={panes}>
        <nav className="pane" aria-label="Contracts and files">
          <ContractsList
            contracts={model.contracts}
            selected={view.selected}
            onSelect={(id) => choose(id, false)}
          />
          <FilesList
            files={model.files}
            selected={view.selected}
            onSelect={(id) => choose(id, false)}
          />
        </nav>
        <ChangeMap
          model={model}
          state={view.map}
          onState={(map) => setView(setMapState(model, view, map))}
          highlight={{ node: target?.node, entity: target?.entity }}
          focus={focus}
          onSelect={(id) => choose(id, true)}
        />
        <CodePane
          key={view.selected ?? ""}
          selected={selected}
          tab={view.tab}
          onTab={(tab) => setView({ ...view, tab })}
          captures={model.captures}
        />
        <button
          type="button"
          className="resizer resizer-left"
          aria-label="Resize the contracts and files pane (arrow keys)"
          onMouseDown={resize.startDrag("left")}
          onKeyDown={resize.keys("left")}
        />
        <button
          type="button"
          className="resizer resizer-right"
          aria-label="Resize the code pane (arrow keys)"
          onMouseDown={resize.startDrag("right")}
          onKeyDown={resize.keys("right")}
        />
      </main>
    </>
  );
}
