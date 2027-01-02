import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { ChangeMap, type MapFocus } from "./change-map.tsx";
import { foldsSafeItems } from "./contract-order.ts";
import { ContractsList } from "./contracts-list.tsx";
import { DetailPane } from "./detail-pane.tsx";
import { FilesList } from "./files-list.tsx";
import { Header } from "./header.tsx";
import { Intro } from "./intro.tsx";
import { Legend } from "./legend.tsx";
import { ScreenTabs } from "./screen-tabs.tsx";
import { mapTarget, resolveSelection } from "./selection.ts";
import { usePaneWidths } from "./use-pane-widths.ts";
import {
  formatHash,
  parseHash,
  select,
  setCode,
  setMapState,
  type ViewState,
} from "./view-state.ts";

const narrow = "(max-width: 999px)";

// A request to centre the map on what the reader or a link selected; a new one every time.
function focusOn(model: ChangeModel, view: ViewState, old?: MapFocus): MapFocus | undefined {
  const selected = view.byDefault === true ? undefined : resolveSelection(model, view.selected);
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
  const [focus, setFocus] = useState<MapFocus | undefined>(() => focusOn(model, view));
  const onMap = view.screen === "map";
  // The map is drawn from the first time it is opened, and kept so pan and zoom stay.
  const [mapDrawn, setMapDrawn] = useState(onMap);
  if (onMap && !mapDrawn) setMapDrawn(true);
  // Counts what the reader picked, to bring its detail into view where the columns are stacked.
  const [picks, setPicks] = useState(0);
  useEffect(() => {
    if (picks > 0 && matchMedia(narrow).matches) panes.current?.children[1]?.scrollIntoView();
  }, [picks]);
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
    const follow = () => {
      const next = parseHash(model, location.hash);
      setView(next);
      setFocus((old) => focusOn(model, next, old) ?? old);
    };
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [model]);
  useEffect(() => {
    if (!(legendOpen || onMap)) return undefined;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (legendOpen) setLegendOpen(false);
      else setView((old) => ({ ...old, screen: "review" }));
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [legendOpen, onMap]);
  const selected = useMemo(() => resolveSelection(model, view.selected), [model, view.selected]);
  const target = selected === undefined ? undefined : mapTarget(selected);
  const folds = useMemo(() => foldsSafeItems(model.contracts, model.files.length), [model]);
  // `fromMap`: picked on the map, where an entity is picked without moving the map.
  const choose = (id: string, fromMap: boolean) => {
    const next = select(model, view, id);
    setView({ ...next, screen: "review" });
    setPicks(picks + 1);
    const picked = resolveSelection(model, id);
    const pickedEntity =
      picked?.kind === "file" && picked.entity !== undefined && picked.contract === undefined;
    if (!(fromMap && pickedEntity)) setFocus((old) => focusOn(model, next, old) ?? old);
  };
  const pick = (id: string) => choose(id, false);
  return (
    <>
      <Header
        model={model}
        legendOpen={legendOpen}
        onToggleLegend={() => setLegendOpen((open) => !open)}
      />
      {legendOpen ? <Legend /> : null}
      <Intro model={model} onSelect={pick} />
      <ScreenTabs shown={view.screen} onShow={(screen) => setView({ ...view, screen })} />
      <main className="panes" ref={panes} hidden={onMap}>
        <nav className="pane" aria-label="Contracts and files">
          <ContractsList
            contracts={model.contracts}
            folds={folds}
            selected={view.selected}
            onSelect={pick}
          />
          <FilesList files={model.files} folds={folds} selected={view.selected} onSelect={pick} />
        </nav>
        <DetailPane
          key={view.selected ?? ""}
          model={model}
          selected={selected}
          code={{ tab: view.tab, consumer: view.consumer }}
          onCode={(code) => setView(setCode(view, code))}
          onSelect={pick}
        />
        <button
          type="button"
          className="resizer"
          aria-label="Resize the contracts and files pane (arrow keys)"
          onMouseDown={resize.startDrag}
          onKeyDown={resize.keys}
        />
      </main>
      {mapDrawn ? (
        <div className="full-map" hidden={!onMap}>
          <ChangeMap
            model={model}
            state={view.map}
            onState={(map) => setView(setMapState(model, view, map))}
            highlight={{ node: target?.node, entity: target?.entity }}
            // The selection made on load is centred on too, once, when the map is first shown.
            focus={
              onMap
                ? (focus ?? (target === undefined ? undefined : { node: target.node, seq: -1 }))
                : undefined
            }
            unchanged={view.unchanged}
            onUnchanged={(unchanged) => setView({ ...view, unchanged })}
            onSelect={(id) => choose(id, true)}
          />
        </div>
      ) : null}
    </>
  );
}
