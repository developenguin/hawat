import { graphlib, layout } from "@dagrejs/dagre";
import type { Folder } from "./map-folders.ts";
import { displayName, type MapData, type MapNode } from "./map-model.ts";

export type Box = { x: number; y: number; width: number; height: number };
export type FolderBox = { path: string; name: string; box: Box; changed: number };
export type Layout = {
  boxes: Map<string, Box>;
  // Collapsed folders by path, with the number of changed files inside.
  collapsed: Map<string, { name: string; changed: number }>;
  folders: FolderBox[];
  // The node that stands for a file: itself, or its outermost collapsed folder.
  owner: Map<string, string>;
  width: number;
  height: number;
};

export const headerHeight = 32;
export const rowHeight = 20;
const padding = 12;
const folderHeader = 20;
const charWidth = 8;

// 160 to 280 by the name; a longer name is clipped in the node.
export const widthOf = (name: string) =>
  Math.min(280, Math.max(160, name.length * charWidth + 130));
export const heightOf = (node: MapNode) => headerHeight + rowHeight * node.entities.length;

const union = (boxes: Box[]): Box => {
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.width));
  const bottom = Math.max(...boxes.map((box) => box.y + box.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
};

// Left to right, importer left of imported. Positions come from the union of both states; leaves
// grow by the padding of the folder boxes around them, so boxes never overlap.
export function layoutMap(map: MapData, root: Folder, expanded: ReadonlySet<string>): Layout {
  const nodes = new Map(map.nodes.map((node) => [node.id, node]));
  const graph = new graphlib.Graph({ compound: true });
  graph.setGraph({ rankdir: "LR", nodesep: 24, ranksep: 64, marginx: 12, marginy: 12 });
  graph.setDefaultEdgeLabel(() => ({}));
  const owner = new Map<string, string>();
  const collapsed = new Map<string, { name: string; changed: number }>();
  const real = new Map<string, { width: number; height: number }>();
  const children = new Map<string, string[]>();
  const walk = (folder: Folder, parent: string | undefined, depth: number) => {
    for (const path of folder.files) {
      const node = nodes.get(path);
      if (node === undefined) continue;
      owner.set(path, path);
      place(path, parent, depth, widthOf(displayName(node)), heightOf(node));
    }
    for (const child of folder.folders) {
      const members = (current: Folder): string[] => [
        ...current.files,
        ...current.folders.flatMap(members),
      ];
      if (expanded.has(child.path)) {
        graph.setNode(child.path, {});
        if (parent !== undefined) graph.setParent(child.path, parent);
        children.set(child.path, []);
        children.get(parent ?? "")?.push(child.path);
        walk(child, child.path, depth + 1);
      } else {
        const files = members(child);
        for (const path of files) owner.set(path, child.path);
        const changed = files.filter((path) => nodes.get(path)?.status !== "unchanged").length;
        collapsed.set(child.path, { name: child.name, changed });
        place(child.path, parent, depth, 220, headerHeight);
      }
    }
  };
  const place = (
    id: string,
    parent: string | undefined,
    depth: number,
    width: number,
    height: number,
  ) => {
    real.set(id, { width, height });
    graph.setNode(id, {
      width: width + 2 * padding * depth,
      height: height + (2 * padding + folderHeader) * depth,
    });
    if (parent !== undefined) graph.setParent(id, parent);
    children.get(parent ?? "")?.push(id);
  };
  children.set("", []);
  walk(root, undefined, 0);
  const seen = new Set<string>();
  for (const edge of map.edges) {
    const [from, to] = [owner.get(edge.from), owner.get(edge.to)];
    if (from === undefined || to === undefined || from === to || seen.has(`${from}\0${to}`))
      continue;
    seen.add(`${from}\0${to}`);
    graph.setEdge(from, to);
  }
  layout(graph);

  const boxes = new Map<string, Box>();
  for (const [id, size] of real) {
    const placed = graph.node(id);
    boxes.set(id, {
      x: placed.x - size.width / 2,
      y: placed.y - size.height / 2 + (folderHeader * depthOf(graph, id)) / 2,
      ...size,
    });
  }
  const folders: FolderBox[] = [];
  const draw = (folder: Folder): Box | undefined => {
    const inner = [
      ...folder.files.flatMap((path) => boxes.get(path) ?? []),
      ...folder.folders.flatMap((child) =>
        expanded.has(child.path) ? (draw(child) ?? []) : (boxes.get(child.path) ?? []),
      ),
    ];
    if (inner.length === 0) return undefined;
    const box = union(inner);
    const outer = {
      x: box.x - padding,
      y: box.y - padding - folderHeader,
      width: box.width + 2 * padding,
      height: box.height + 2 * padding + folderHeader,
    };
    if (folder.path !== "") {
      const changed = [...owner].filter(
        ([file, holder]) =>
          holder === file &&
          file.startsWith(folder.path) &&
          nodes.get(file)?.status !== "unchanged",
      ).length;
      folders.push({ path: folder.path, name: folder.name, box: outer, changed });
    }
    return outer;
  };
  const topLevel = [
    ...root.files.flatMap((path) => boxes.get(path) ?? []),
    ...root.folders.flatMap((child) =>
      expanded.has(child.path) ? (draw(child) ?? []) : (boxes.get(child.path) ?? []),
    ),
  ];
  const bounds = topLevel.length === 0 ? { x: 0, y: 0, width: 1, height: 1 } : union(topLevel);
  return {
    boxes,
    collapsed,
    folders: folders.toSorted((a, b) => a.path.length - b.path.length),
    owner,
    width: bounds.x + bounds.width + padding,
    height: bounds.y + bounds.height + padding,
  };
}

function depthOf(graph: graphlib.Graph, id: string): number {
  let depth = 0;
  for (let parent = graph.parent(id); parent !== undefined; parent = graph.parent(parent))
    depth += 1;
  return depth;
}
