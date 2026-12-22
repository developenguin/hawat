import type { ChangeModel } from "../core/model/change-model.ts";
import type { MapState } from "./map-model.ts";
import { type Selected, resolveSelection } from "./selection.ts";

export type ViewState = { selected: string | undefined; map: MapState };
type Model = Pick<ChangeModel, "files" | "contracts" | "neighbours" | "graph">;

export const initialView: ViewState = { selected: undefined, map: "head" };

// Whether a selection exists in one of the two states of the map. A neighbour is drawn only
// while something it imports, or that imports it, is.
function presentIn(model: Model, selected: Selected, map: MapState): boolean {
  if (selected.kind === "neighbour") {
    const { path } = selected.neighbour;
    return model.graph[map].some((edge) => edge.from === path || edge.to === path);
  }
  const status = selected.entity?.status ?? selected.file.status;
  return map === "base" ? status !== "new" : status !== "removed";
}

// `#sel=<id>&state=head`. An id the model doesn't hold, or a state that isn't one, is ignored; a
// selection that only exists in the other state shows that state.
export function parseHash(model: Model, hash: string): ViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const state = params.get("state");
  const map = state === "base" || state === "head" ? state : initialView.map;
  const id = params.get("sel");
  return id === null
    ? { selected: undefined, map }
    : select(model, { selected: undefined, map }, id);
}

// Head is the default, so only a selection or Base is written.
export function formatHash(view: ViewState): string {
  if (view.selected === undefined) return view.map === "base" ? "#state=base" : "";
  return `#sel=${encodeURIComponent(view.selected)}&state=${view.map}`;
}

// Selecting something that only exists in the other state shows that state.
export function select(model: Model, view: ViewState, id: string): ViewState {
  const selected = resolveSelection(model, id);
  if (selected === undefined) return view;
  const other = view.map === "head" ? "base" : "head";
  return { selected: id, map: presentIn(model, selected, view.map) ? view.map : other };
}

// A selection that doesn't exist in the new state is dropped.
export function setMapState(model: Model, view: ViewState, map: MapState): ViewState {
  const selected = resolveSelection(model, view.selected);
  const keep = selected !== undefined && presentIn(model, selected, map);
  return { selected: keep ? view.selected : undefined, map };
}
