import type { ChangeModel } from "../core/model/change-model.ts";
import type { MapState } from "./map-model.ts";
import { type Selected, resolveSelection } from "./selection.ts";

export type ViewState = { selected: string | undefined; map: MapState };
type Model = Pick<ChangeModel, "files" | "contracts" | "neighbours">;

export const initialView: ViewState = { selected: undefined, map: "head" };

// Whether a selection exists in one of the two states of the map.
function presentIn(selected: Selected, map: MapState): boolean {
  if (selected.kind === "neighbour") return true;
  const status = selected.entity?.status ?? selected.file.status;
  return map === "base" ? status !== "new" : status !== "removed";
}

// `#sel=<id>&state=head`; an id the model doesn't hold, or a state that isn't one, is ignored.
export function parseHash(model: Model, hash: string): ViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const id = params.get("sel") ?? undefined;
  const selected = resolveSelection(model, id) === undefined ? undefined : id;
  const state = params.get("state");
  return { selected, map: state === "base" || state === "head" ? state : initialView.map };
}

export function formatHash(view: ViewState): string {
  if (view.selected === undefined) return "";
  const id = encodeURIComponent(view.selected);
  return `#sel=${id}&state=${view.map}`;
}

// Selecting something that only exists in the other state shows that state.
export function select(model: Model, view: ViewState, id: string): ViewState {
  const selected = resolveSelection(model, id);
  if (selected === undefined) return view;
  const other = view.map === "head" ? "base" : "head";
  return { selected: id, map: presentIn(selected, view.map) ? view.map : other };
}

// A selection that doesn't exist in the new state is dropped.
export function setMapState(model: Model, view: ViewState, map: MapState): ViewState {
  const selected = resolveSelection(model, view.selected);
  const keep = selected !== undefined && presentIn(selected, map);
  return { selected: keep ? view.selected : undefined, map };
}
