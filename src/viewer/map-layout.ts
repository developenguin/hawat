import { graphlib, layout, type Point } from "@dagrejs/dagre";
import type { MapData } from "./map-model.ts";

export type Box = { x: number; y: number; width: number; height: number };
export type Layout = {
  boxes: Map<string, Box>;
  paths: Map<string, string>;
  width: number;
  height: number;
};

const headerHeight = 32;
const charWidth = 8;

export const widthOf = (name: string) => Math.min(280, Math.max(160, name.length * charWidth + 96));

// Left to right, importer left of imported. Positions come from the union of both states.
export function layoutMap(map: MapData): Layout {
  const graph = new graphlib.Graph();
  graph.setGraph({ rankdir: "LR", nodesep: 24, ranksep: 64, marginx: 12, marginy: 12 });
  graph.setDefaultEdgeLabel(() => ({}));
  for (const node of map.nodes) {
    graph.setNode(node.id, {
      width: widthOf(node.id.split("/").at(-1) ?? node.id),
      height: headerHeight,
    });
  }
  for (const edge of map.edges) graph.setEdge(edge.from, edge.to);
  layout(graph);
  const boxes = new Map(
    map.nodes.map((node) => {
      const placed = graph.node(node.id);
      return [
        node.id,
        {
          x: placed.x - placed.width / 2,
          y: placed.y - placed.height / 2,
          width: placed.width,
          height: placed.height,
        },
      ];
    }),
  );
  const paths = new Map(
    map.edges.map((edge) => {
      const points: Point[] = graph.edge(edge.from, edge.to).points ?? [];
      return [
        `${edge.from}\0${edge.to}`,
        points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x},${point.y}`).join(" "),
      ];
    }),
  );
  const { width = 0, height = 0 } = graph.graph();
  return { boxes, paths, width, height };
}
