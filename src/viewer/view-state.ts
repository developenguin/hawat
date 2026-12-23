import type { ChangeModel } from "../core/model/change-model.ts";
import { type CodeTab, isCodeTab } from "./code-tabs.ts";
import type { MapState } from "./map-model.ts";
import { type Selected, resolveSelection } from "./selection.ts";

export type ViewState = { selected: string | undefined; map: MapState; tab: CodeTab };
type Model = Pick<ChangeModel, "files" | "contracts" | "neighbours" | "graph">;

export const initialView: ViewState = { selected: undefined, map: "head", tab: "diff" };

// Whether a selection exists in one of the two states of the map. A neighbour is drawn only
// while something it imports, or that imports it, is.
function presentIn(model: Model, selected: Selected, map: MapState): boolean {
  if (selected.kind === "neighbour") {
    const { path } = selected.neighbour;
    return model.graph[map].some((edge) => edge.from === path || edge.to === path);
  }
  const status = selected.contract?.status ?? selected.entity?.status ?? selected.file.status;
  return map === "base" ? status !== "new" && status !== "added" : status !== "removed";
}

// `#sel=<id>&state=head&tab=diff`. An id the model doesn't hold, or a state that isn't one, is ignored; a
// selection that only exists in the other state shows that state.
export function parseHash(model: Model, hash: string): ViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const state = params.get("state");
  const map = state === "base" || state === "head" ? state : initialView.map;
  const id = params.get("sel");
  const asked = params.get("tab");
  const tab = isCodeTab(asked) ? asked : initialView.tab;
  const start = { ...initialView, map, tab };
  return id === null ? start : { ...select(model, start, id), tab };
}

// Head is the default, so only a selection or Base is written.
export function formatHash(view: ViewState): string {
  if (view.selected === undefined) return view.map === "base" ? "#state=base" : "";
  return `#sel=${encodeURIComponent(view.selected)}&state=${view.map}&tab=${view.tab}`;
}

// Selecting opens the Diff tab, and something that only exists in the other state shows that state.
export function select(model: Model, view: ViewState, id: string): ViewState {
  const selected = resolveSelection(model, id);
  if (selected === undefined) return view;
  const other = view.map === "head" ? "base" : "head";
  return {
    selected: id,
    map: presentIn(model, selected, view.map) ? view.map : other,
    tab: "diff",
  };
}

// A selection that doesn't exist in the new state is dropped.
export function setMapState(model: Model, view: ViewState, map: MapState): ViewState {
  const selected = resolveSelection(model, view.selected);
  const keep = selected !== undefined && presentIn(model, selected, map);
  return { ...view, selected: keep ? view.selected : undefined, map };
}
