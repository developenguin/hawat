import { useMemo, useRef, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { layoutMap } from "./map-layout.ts";
import { buildMap, type MapNode, type MapState, visibleIn } from "./map-model.ts";
import { marker } from "./statuses.ts";

type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };

function Node({ node, x, y, width }: { node: MapNode; x: number; y: number; width: number }) {
  const { symbol, label } = marker(node.status);
  const name = node.label.includes(" → ")
    ? (node.label.split("/").at(-1) ?? node.label)
    : node.id.split("/").at(-1);
  return (
    <g
      className={`map-node status-${node.status}${node.breaking ? " breaking" : ""}`}
      transform={`translate(${x},${y})`}
      role="img"
      aria-label={`${node.label}, ${node.breaking ? "Breaking, " : ""}${label}`}
    >
      <title>{node.label}</title>
      <rect width={width} height={32} rx={4} />
      <text x={8} y={20} className="map-name">
        {node.breaking ? "⚠ " : ""}
        {symbol} {name}
      </text>
      <text x={width - 8} y={20} textAnchor="end" className="map-label">
        {label}
      </text>
    </g>
  );
}

export function ChangeMap({ model }: { model: ChangeModel }) {
  const map = useMemo(() => buildMap(model), [model]);
  const layout = useMemo(() => layoutMap(map), [map]);
  const [state, setState] = useState<MapState>("head");
  const [view, setView] = useState<View>(fitted);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const shown = visibleIn(map, state);
  const nodes = new Map(shown.nodes.map((node) => [node.id, node]));
  return (
    <section className="pane" aria-label="Change map">
      <div className="map-toolbar">
        <div role="group" aria-label="State">
          {(["base", "head"] as const).map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={state === name}
              onClick={() => setState(name)}
            >
              {name === "base" ? "Base" : "Head"}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setView(fitted)}>
          Fit
        </button>
      </div>
      <svg
        className="map"
        viewBox={`0 0 ${Math.max(layout.width, 1)} ${Math.max(layout.height, 1)}`}
        role="group"
        aria-label="Files and their imports"
        onWheel={(event) => {
          const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
          setView((current) => ({
            ...current,
            scale: Math.min(4, Math.max(0.2, current.scale * factor)),
          }));
        }}
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start === null) return;
          drag.current = { x: event.clientX, y: event.clientY };
          setView((current) => ({
            ...current,
            x: current.x + event.clientX - start.x,
            y: current.y + event.clientY - start.y,
          }));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <defs>
          <marker
            id="arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="8"
            markerHeight="8"
            orient="auto"
          >
            <path d="M0,0 L10,5 L0,10 z" className="map-arrow" />
          </marker>
        </defs>
        <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>
          {shown.edges.map((edge) => (
            <path
              key={`${edge.from}${edge.to}`}
              className="map-edge"
              data-from={edge.from}
              data-to={edge.to}
              d={layout.paths.get(`${edge.from}\0${edge.to}`)}
              markerEnd="url(#arrow)"
            />
          ))}
          {[...nodes.values()].map((node) => {
            const box = layout.boxes.get(node.id);
            return box === undefined ? null : (
              <Node key={node.id} node={node} x={box.x} y={box.y} width={box.width} />
            );
          })}
        </g>
      </svg>
    </section>
  );
}
