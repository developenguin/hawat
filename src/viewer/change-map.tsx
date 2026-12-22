import { useMemo, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { layoutMap } from "./map-layout.ts";
import { buildMap, displayName, type MapNode, type MapState, visibleIn } from "./map-model.ts";
import { marker } from "./statuses.ts";
import { usePanZoom } from "./use-pan-zoom.ts";

const nameChars = (width: number, label: string) => Math.floor((width - 24 - label.length * 7) / 8);
const clip = (text: string, chars: number) =>
  text.length <= chars ? text : `${text.slice(0, Math.max(chars - 1, 1))}…`;

function Node({ node, x, y, width }: { node: MapNode; x: number; y: number; width: number }) {
  const { symbol, label } = marker(node.status);
  const name = displayName(node);
  const shown = clip(`${node.breaking ? "⚠ " : ""}${symbol} ${name}`, nameChars(width, label));
  return (
    <g
      className={`map-node status-${node.status}${node.breaking ? " breaking" : ""}`}
      transform={`translate(${x},${y})`}
      role="img"
      aria-label={`${node.label}, ${node.breaking ? "Breaking, " : ""}${label}`}
    >
      <title>{node.label}</title>
      {node.breaking ? (
        <rect className="map-ring" x={-4} y={-4} width={width + 8} height={40} rx={6} />
      ) : null}
      <rect width={width} height={32} rx={4} />
      <text x={8} y={20} className="map-name">
        {shown}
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
  const { view, fit, svg, handlers } = usePanZoom(layout.width);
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
        <button type="button" onClick={fit}>
          Fit
        </button>
      </div>
      <svg
        className="map"
        viewBox={`0 0 ${Math.max(layout.width, 1)} ${Math.max(layout.height, 1)}`}
        role="group"
        aria-label="Files and their imports"
        ref={svg}
        {...handlers}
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
              key={`${edge.from}\0${edge.to}`}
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
