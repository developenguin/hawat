import type { ChangeModel } from "../core/model/change-model.ts";
import { type CodeTab, isCodeTab } from "./code-tabs.ts";
import { orderContracts } from "./contract-order.ts";
import type { MapState } from "./map-model.ts";
import { type Selected, resolveSelection } from "./selection.ts";

export type ViewState = {
  selected: string | undefined;
  // Chosen by the page on load, not by the reader or a link: not written to the link.
  byDefault?: true;
  screen: "review" | "map";
  // Whether the full map draws the files that didn't change.
  unchanged: boolean;
  map: MapState;
  // The code the reader asked for, if any, and whose: a consumer's instead of the item's own.
  tab: CodeTab | undefined;
  consumer: string | undefined;
};
type Model = Pick<ChangeModel, "files" | "contracts" | "neighbours" | "graph">;

export const initialView: ViewState = {
  selected: undefined,
  screen: "review",
  unchanged: true,
  map: "head",
  tab: undefined,
  consumer: undefined,
};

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

// `#sel=<id>&view=map&unchanged=hidden&state=head&code=diff&consumer=<path>`. An id the model doesn't hold, or a
// value that isn't one, is ignored; a selection that only exists in the other state shows that
// state. Without a selection, the first breaking contract is picked.
export function parseHash(model: Model, hash: string): ViewState {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const state = params.get("state");
  const map = state === "base" || state === "head" ? state : initialView.map;
  const id = params.get("sel");
  const asked = params.get("code");
  const tab = isCodeTab(asked) ? asked : undefined;
  const other = params.get("consumer") ?? undefined;
  const consumer = tab && resolveSelection(model, other) ? other : undefined;
  const screen = params.get("view") === "map" ? "map" : "review";
  const unchanged = params.get("unchanged") !== "hidden";
  const start: ViewState = { ...initialView, screen, unchanged, map };
  if (id !== null && resolveSelection(model, id) !== undefined) {
    return { ...select(model, start, id), screen, tab, consumer };
  }
  const first = orderContracts(model.contracts).breaking[0]?.id;
  return first === undefined ? start : { ...start, selected: first, byDefault: true };
}

// Head, the Review tab and closed code are the defaults, so only the rest is written.
export function formatHash(view: ViewState): string {
  const parts: string[] = [];
  const picked = view.selected !== undefined && view.byDefault !== true;
  if (picked) parts.push(`sel=${encodeURIComponent(view.selected ?? "")}`);
  if (view.screen === "map") parts.push("view=map");
  if (!view.unchanged) parts.push("unchanged=hidden");
  if (picked) parts.push(`state=${view.map}`);
  else if (view.map === "base") parts.push("state=base");
  if (view.tab !== undefined) parts.push(`code=${view.tab}`);
  if (view.consumer !== undefined) parts.push(`consumer=${encodeURIComponent(view.consumer)}`);
  return parts.length === 0 ? "" : `#${parts.join("&")}`;
}

// Opening or closing code is the reader's own doing, so the selection goes into the link too.
export function setCode(view: ViewState, code: Pick<ViewState, "tab" | "consumer">): ViewState {
  const next = { ...view, ...code };
  delete next.byDefault;
  return next;
}

// Selecting closes the code, and something that only exists in the other state shows that state.
export function select(model: Model, view: ViewState, id: string): ViewState {
  const selected = resolveSelection(model, id);
  if (selected === undefined) return view;
  const other = view.map === "head" ? "base" : "head";
  return {
    selected: id,
    screen: view.screen,
    unchanged: view.unchanged,
    map: presentIn(model, selected, view.map) ? view.map : other,
    tab: undefined,
    consumer: undefined,
  };
}

// A selection that doesn't exist in the new state is dropped.
export function setMapState(model: Model, view: ViewState, map: MapState): ViewState {
  const selected = resolveSelection(model, view.selected);
  const keep = selected !== undefined && presentIn(model, selected, map);
  if (keep) return { ...view, map };
  return { ...view, selected: undefined, tab: undefined, consumer: undefined, map };
}
