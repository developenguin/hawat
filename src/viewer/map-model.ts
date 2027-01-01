import type { ChangeModel } from "../core/model/change-model.ts";
import { compareUtf8 } from "./compare.ts";

export type MapState = "base" | "head";
export type MapEntity = {
  id: string;
  name: string;
  status: "new" | "changed" | "removed";
  inBase: boolean;
  inHead: boolean;
};
export type MapNode = {
  entities: MapEntity[];
  id: string;
  label: string;
  status: "new" | "changed" | "removed" | "renamed" | "unchanged";
  breaking: boolean;
  inBase: boolean;
  inHead: boolean;
};
export type MapEdge = { from: string; to: string; inBase: boolean; inHead: boolean };
export type MapData = { nodes: MapNode[]; edges: MapEdge[] };

const basename = (path: string) => path.split("/").at(-1) ?? path;

// The name a node shows: the file's name, or `old → new` for a rename.
export const displayName = (node: MapNode) => node.label.split(" → ").map(basename).join(" → ");

const byId = <T extends { id: string }>(first: T, second: T) => compareUtf8(first.id, second.id);

// The union of both states: a renamed file is one node, whose edges at base are mapped from its
// old path. Sorted, so the layout doesn't depend on the model's order.
export function buildMap(model: ChangeModel): MapData {
  const renamed = new Map(
    model.files.flatMap((file) =>
      file.previousPath === undefined ? [] : [[file.previousPath, file.path] as const],
    ),
  );
  // A renamed file's removed contracts are listed under its old path.
  const breaking = new Set(
    model.contracts
      .filter((contract) => contract.breaking)
      .map((contract) => renamed.get(contract.path) ?? contract.path),
  );
  const nodes: MapNode[] = [
    ...model.files.map((file) => ({
      id: file.path,
      label: file.previousPath === undefined ? file.path : `${file.previousPath} → ${file.path}`,
      status: file.status,
      breaking: breaking.has(file.path),
      entities: file.entities.map((entity) => ({
        id: entity.id,
        name: entity.name,
        status: entity.status,
        inBase: entity.status !== "new",
        inHead: entity.status !== "removed",
      })),
      inBase: file.status !== "new",
      inHead: file.status !== "removed",
    })),
    ...model.neighbours
      .filter((neighbour) => !neighbour.offMap)
      .map((neighbour) => ({
        id: neighbour.path,
        label: neighbour.path,
        status: "unchanged" as const,
        breaking: false,
        entities: [],
        inBase: true,
        inHead: true,
      })),
  ].toSorted(byId);
  const known = new Set(nodes.map((node) => node.id));
  const edges = new Map<string, MapEdge>();
  for (const state of ["base", "head"] as const) {
    for (const edge of model.graph[state]) {
      const [from, to] = [edge.from, edge.to].map(
        (path) => (state === "base" ? renamed.get(path) : undefined) ?? path,
      );
      if (from === undefined || to === undefined || !known.has(from) || !known.has(to)) continue;
      const key = `${from}\0${to}`;
      const existing = edges.get(key) ?? { from, to, inBase: false, inHead: false };
      edges.set(
        key,
        state === "base" ? { ...existing, inBase: true } : { ...existing, inHead: true },
      );
    }
  }
  return {
    nodes,
    edges: [...edges.values()].toSorted(
      (a, b) =>
        Number(`${a.from}${a.to}` > `${b.from}${b.to}`) -
        Number(`${a.from}${a.to}` < `${b.from}${b.to}`),
    ),
  };
}

// What one state shows: the files that exist in it and their connections; a neighbour only
// while one of its connections does.
export function visibleIn(map: MapData, state: MapState) {
  const present = (item: { inBase: boolean; inHead: boolean }) =>
    state === "base" ? item.inBase : item.inHead;
  const edges = map.edges.filter(present);
  const connected = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
  const nodes = map.nodes.filter(
    (node) => present(node) && (node.status !== "unchanged" || connected.has(node.id)),
  );
  const shown = new Set(nodes.map((node) => node.id));
  return { nodes, edges: edges.filter((edge) => shown.has(edge.from) && shown.has(edge.to)) };
}

// The map without the files that didn't change, and without their connections.
export function changedOnly({ nodes, edges }: MapData): MapData {
  const kept = nodes.filter((node) => node.status !== "unchanged");
  const known = new Set(kept.map((node) => node.id));
  return { nodes: kept, edges: edges.filter((edge) => known.has(edge.from) && known.has(edge.to)) };
}
