import { useMemo, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { allFolderPaths, buildFolders, descendantPaths } from "./map-folders.ts";
import { type Box, folderHeader, headerHeight, layoutMap, rowHeight } from "./map-layout.ts";
import { buildMap, displayName, type MapNode, type MapState, visibleIn } from "./map-model.ts";
import { marker } from "./statuses.ts";
import { usePanZoom } from "./use-pan-zoom.ts";

// Above this many changed files and neighbours every folder starts collapsed.
const collapseAbove = 150;

const nameChars = (width: number, label: string) => Math.floor((width - 24 - label.length * 7) / 8);
const clip = (text: string, chars: number) =>
  text.length <= chars ? text : `${text.slice(0, Math.max(chars - 1, 1))}…`;

function Node({ node, box, state }: { node: MapNode; box: Box; state: MapState }) {
  const { symbol, label } = marker(node.status);
  const text = clip(
    `${node.breaking ? "⚠ " : ""}${symbol} ${displayName(node)}`,
    nameChars(box.width, label),
  );
  return (
    <g
      className={`map-node status-${node.status}${node.breaking ? " breaking" : ""}`}
      transform={`translate(${box.x},${box.y})`}
      role="img"
      aria-label={`${node.label}, ${node.breaking ? "Breaking, " : ""}${label}`}
    >
      <title>{node.label}</title>
      {node.breaking ? (
        <rect
          className="map-ring"
          x={-4}
          y={-4}
          width={box.width + 8}
          height={box.height + 8}
          rx={6}
        />
      ) : null}
      <rect width={box.width} height={box.height} rx={4} />
      <text x={8} y={20} className="map-name">
        {text}
      </text>
      <text x={box.width - 8} y={20} textAnchor="end" className="map-label">
        {label}
      </text>
      {node.entities.map((entity, index) => {
        if (!(state === "base" ? entity.inBase : entity.inHead)) return null;
        const entityMarker = marker(entity.status);
        const y = headerHeight + rowHeight * index + 14;
        return (
          <g
            key={entity.id}
            className={`map-entity status-${entity.status}`}
            role="img"
            aria-label={`${entity.name}, ${entityMarker.label}`}
          >
            <text x={16} y={y} className="map-name">
              {clip(
                `${entityMarker.symbol} ${entity.name}`,
                nameChars(box.width, entityMarker.label) - 1,
              )}
            </text>
            <text x={box.width - 8} y={y} textAnchor="end" className="map-label">
              {entityMarker.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function edgePath(from: Box, to: Box) {
  const forward = from.x + from.width <= to.x;
  const [startX, endX] = forward ? [from.x + from.width, to.x] : [from.x, to.x + to.width];
  const [startY, endY] = [from.y + from.height / 2, to.y + to.height / 2];
  const middle = (startX + endX) / 2;
  return `M${startX},${startY} C${middle},${startY} ${middle},${endY} ${endX},${endY}`;
}

export function ChangeMap({ model }: { model: ChangeModel }) {
  const map = useMemo(() => buildMap(model), [model]);
  const root = useMemo(() => buildFolders(map.nodes.map((node) => node.id)), [map]);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() =>
    map.nodes.length > collapseAbove ? new Set() : new Set(allFolderPaths(root)),
  );
  const layout = useMemo(() => layoutMap(map, root, expanded), [map, root, expanded]);
  const [state, setState] = useState<MapState>("head");
  const { view, fit, svg, handlers } = usePanZoom(layout.width);
  const shown = visibleIn(map, state);
  const edges = new Map(
    shown.edges.flatMap((edge) => {
      const [from, to] = [layout.owner.get(edge.from), layout.owner.get(edge.to)];
      return from === undefined || to === undefined || from === to
        ? []
        : [[`${from}\0${to}`, { from, to }] as const];
    }),
  );
  const toggle = (path: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (current.has(path))
        for (const descendant of descendantPaths(root, path)) next.delete(descendant);
      else next.add(path);
      return next;
    });
  const activate = (path: string) => ({
    onClick: () => toggle(path),
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle(path);
      }
    },
  });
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
          {layout.folders.map((folder) => (
            <g
              key={folder.path}
              className="map-folder"
              transform={`translate(${folder.box.x},${folder.box.y})`}
            >
              <rect width={folder.box.width} height={folder.box.height} rx={6} />
              <g
                className="map-folder-header"
                role="button"
                tabIndex={0}
                aria-expanded="true"
                aria-label={`${folder.name}, ${folder.changed} changed files`}
                {...activate(folder.path)}
              >
                <rect width={folder.box.width} height={folderHeader} fill="transparent" />
                <text x={8} y={14}>
                  ▾ {folder.name} · {folder.changed}
                </text>
              </g>
            </g>
          ))}
          {[...edges.values()].map(({ from, to }) => {
            const [a, b] = [layout.boxes.get(from), layout.boxes.get(to)];
            return a === undefined || b === undefined ? null : (
              <path
                key={`${from}\0${to}`}
                className="map-edge"
                data-from={from}
                data-to={to}
                d={edgePath(a, b)}
                markerEnd="url(#arrow)"
              />
            );
          })}
          {shown.nodes.map((node) => {
            const box =
              layout.owner.get(node.id) === node.id ? layout.boxes.get(node.id) : undefined;
            return box === undefined ? null : (
              <Node key={node.id} node={node} box={box} state={state} />
            );
          })}
          {[...layout.collapsed].map(([path, folder]) => {
            const box = layout.boxes.get(path);
            return box === undefined ? null : (
              <g
                key={path}
                className="map-node map-collapsed"
                transform={`translate(${box.x},${box.y})`}
                role="button"
                tabIndex={0}
                aria-expanded="false"
                aria-label={`${folder.name}, ${folder.changed.length} changed files`}
                {...activate(path)}
              >
                <title>{[path, ...folder.changed].join("\n")}</title>
                <rect width={box.width} height={box.height} rx={4} />
                <text x={8} y={20} className="map-name">
                  ▸ {folder.name} · {folder.changed.length}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </section>
  );
}
