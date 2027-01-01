import { type KeyboardEvent, useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { allFolderPaths, buildFolders, descendantPaths } from "./map-folders.ts";
import { type Box, folderHeader, headerHeight, layoutMap, rowHeight } from "./map-layout.ts";
import {
  buildMap,
  changedOnly,
  displayName,
  type MapNode,
  type MapState,
  visibleIn,
} from "./map-model.ts";
import { fileOrder } from "./file-tree.ts";
import { Overview } from "./overview.tsx";
import { StatusIcon } from "./status-icon.tsx";
import { marker } from "./statuses.ts";
import { usePanZoom } from "./use-pan-zoom.ts";

// Above this many changed files and neighbours every folder starts collapsed.
const collapseAbove = 150;

const nameChars = (width: number, label: string) => Math.floor((width - 24 - label.length * 8) / 9);
const clip = (text: string, chars: number) =>
  text.length <= chars ? text : `${text.slice(0, Math.max(chars - 1, 1))}…`;

type Choose = { onSelect: (id: string) => void };
type Highlight = { node: string | undefined; entity: string | undefined };

// Enter or Space does what a click does.
const activateWith = (action: () => void) => (event: KeyboardEvent) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    action();
  }
};

function Node({
  node,
  box,
  state,
  highlight,
  onSelect,
}: { node: MapNode; box: Box; state: MapState; highlight: Highlight } & Choose) {
  const { label } = marker(node.status);
  // Where the name starts, after the icons: 18 each.
  const iconCount = (node.breaking ? 1 : 0) + (node.status === "unchanged" ? 0 : 1);
  const text = clip(displayName(node), nameChars(box.width, label) - iconCount * 2);
  const name = `${node.label}, ${node.breaking ? "Breaking, " : ""}${label}`;
  const selected = highlight.node === node.id && highlight.entity === undefined;
  const choose = () => onSelect(node.id);
  return (
    <g
      className={`map-node status-${node.status}${node.breaking ? " breaking" : ""}`}
      transform={`translate(${box.x},${box.y})`}
      role="group"
      aria-label={name}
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
      {highlight.node === node.id ? (
        <rect
          className="map-selected"
          width={6}
          height={highlight.entity === undefined ? box.height : headerHeight}
        />
      ) : null}
      <g
        className="map-node-header"
        role="button"
        tabIndex={0}
        aria-label={name}
        aria-current={selected}
        onClick={choose}
        onKeyDown={activateWith(choose)}
      >
        <rect className="map-hit" width={box.width} height={headerHeight} />
        {node.breaking ? <StatusIcon id="breaking" x={6} y={8} size={16} /> : null}
        <StatusIcon id={node.status} x={node.breaking ? 24 : 6} y={8} size={16} />
        <text x={8 + iconCount * 18} y={20} className="map-name">
          {text}
        </text>
        <text x={box.width - 8} y={20} textAnchor="end" className="map-label">
          {label}
        </text>
      </g>
      {node.entities.map((entity, index) => {
        if (!(state === "base" ? entity.inBase : entity.inHead)) return null;
        const entityMarker = marker(entity.status);
        const top = headerHeight + rowHeight * index;
        const chosen = highlight.entity === entity.id;
        const chooseEntity = () => onSelect(entity.id);
        return (
          <g
            key={entity.id}
            className={`map-entity status-${entity.status}`}
            role="button"
            tabIndex={0}
            aria-label={`${entity.name}, ${entityMarker.label}`}
            aria-current={chosen}
            onClick={chooseEntity}
            onKeyDown={activateWith(chooseEntity)}
          >
            <rect className="map-hit" y={top} width={box.width} height={rowHeight} />
            {chosen ? <rect className="map-selected" y={top} width={6} height={rowHeight} /> : null}
            <StatusIcon id={entity.status} x={12} y={top + 3} size={14} />
            <text x={30} y={top + 14} className="map-name">
              {clip(entity.name, nameChars(box.width, entityMarker.label) - 3)}
            </text>
            <text x={box.width - 8} y={top + 14} textAnchor="end" className="map-label">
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

// Where a folder's box starts, open or closed; the drawing's corner without one.
function cornerOf(layout: ReturnType<typeof layoutMap>, path: string | undefined) {
  const box =
    path === undefined
      ? undefined
      : (layout.boxes.get(path) ?? layout.folders.find((folder) => folder.path === path)?.box);
  return box ?? { x: 0, y: 0 };
}

export type MapFocus = { node: string; seq: number };

export function ChangeMap({
  model,
  state,
  onState,
  highlight,
  focus,
  onSelect,
  unchanged,
  onUnchanged,
}: {
  // Whether the files that didn't change are drawn (R12).
  unchanged: boolean;
  onUnchanged: (unchanged: boolean) => void;
  model: ChangeModel;
  state: MapState;
  onState: (state: MapState) => void;
  highlight: Highlight;
  // Asks the map to open the folders around a node and centre on it, once per `seq`.
  focus: MapFocus | undefined;
} & Choose) {
  const full = useMemo(() => buildMap(model), [model]);
  const map = useMemo(() => (unchanged ? full : changedOnly(full)), [full, unchanged]);
  const root = useMemo(() => buildFolders(map.nodes.map((node) => node.id)), [map]);
  const order = useMemo(
    () => new Map(fileOrder(model.files).map((path, index) => [path, index])),
    [model],
  );
  // Folders the reader opened or closed; the rest follow the number of files drawn.
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map());
  const expanded = useMemo(() => {
    const open = map.nodes.length <= collapseAbove;
    return new Set(allFolderPaths(root).filter((path) => choices.get(path) ?? open));
  }, [map, root, choices]);
  const choose = (paths: string[], open: boolean) =>
    setChoices((current) => new Map([...current, ...paths.map((path) => [path, open] as const)]));
  const layout = useMemo(() => layoutMap(map, root, expanded), [map, root, expanded]);
  const { view, fit, center, keepInPlace, svg, handlers } = usePanZoom();
  const drawn = useRef(layout);
  // The last folder opened or closed, which stays put.
  const [toggled, setToggled] = useState<string | undefined>(undefined);
  const drawnUnchanged = useRef(unchanged);
  useLayoutEffect(() => {
    const before = drawn.current;
    drawn.current = layout;
    const filtered = drawnUnchanged.current !== unchanged;
    drawnUnchanged.current = unchanged;
    if (before === layout) return;
    if (filtered) fit();
    else keepInPlace(before, layout, cornerOf(before, toggled), cornerOf(layout, toggled));
  }, [layout, toggled, keepInPlace, unchanged, fit]);
  const shown = visibleIn(map, state);
  const centred = useRef<number | undefined>(undefined);
  // A new request opens the folders around its node (adjusted while rendering, so the first
  // draw already has them open).
  const [opened, setOpened] = useState<number | undefined>(undefined);
  if (focus !== undefined && focus.seq !== opened) {
    setOpened(focus.seq);
    choose(
      allFolderPaths(root).filter((path) => focus.node.startsWith(path)),
      true,
    );
  }
  useEffect(() => {
    if (focus === undefined || centred.current === focus.seq) return;
    // A file that isn't drawn is not returned to later.
    if (!map.nodes.some((node) => node.id === focus.node)) {
      centred.current = focus.seq;
      return;
    }
    const box =
      layout.owner.get(focus.node) === focus.node ? layout.boxes.get(focus.node) : undefined;
    if (box === undefined) return;
    centred.current = focus.seq;
    center(box.x + box.width / 2, box.y + box.height / 2, layout.width, layout.height);
  }, [focus, map, layout, center]);
  const edges = new Map(
    shown.edges.flatMap((edge) => {
      const [from, to] = [layout.owner.get(edge.from), layout.owner.get(edge.to)];
      return from === undefined || to === undefined || from === to
        ? []
        : [[`${from}\0${to}`, { from, to }] as const];
    }),
  );
  const picked = map.nodes.find((node) => node.id === highlight.node);
  const pickedBox =
    picked && layout.owner.get(picked.id) === picked.id ? layout.boxes.get(picked.id) : undefined;
  const focused = picked && pickedBox && { name: displayName(picked), box: pickedBox };
  const toggle = (path: string) => {
    setToggled(path);
    if (expanded.has(path)) choose([...descendantPaths(root, path)], false);
    else choose([path], true);
  };
  const activate = (path: string) => ({
    onClick: () => toggle(path),
    onKeyDown: activateWith(() => toggle(path)),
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
              onClick={() => onState(name)}
            >
              {name === "base" ? "Base" : "Head"}
            </button>
          ))}
        </div>
        <label>
          <input
            type="checkbox"
            checked={unchanged}
            onChange={(event) => onUnchanged(event.currentTarget.checked)}
          />{" "}
          Show unchanged files
        </label>
        {focused === undefined ? null : (
          <button
            type="button"
            onClick={() =>
              center(
                focused.box.x + focused.box.width / 2,
                focused.box.y + focused.box.height / 2,
                layout.width,
                layout.height,
              )
            }
          >
            Focus: {focused.name}
          </button>
        )}
        <button type="button" onClick={fit}>
          Fit all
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
          {shown.nodes
            .toSorted(
              (first, second) =>
                (order.get(first.id) ?? Number.MAX_SAFE_INTEGER) -
                (order.get(second.id) ?? Number.MAX_SAFE_INTEGER),
            )
            .map((node) => {
              const box =
                layout.owner.get(node.id) === node.id ? layout.boxes.get(node.id) : undefined;
              return box === undefined ? null : (
                <Node
                  key={node.id}
                  node={node}
                  box={box}
                  state={state}
                  highlight={highlight}
                  onSelect={onSelect}
                />
              );
            })}
        </g>
      </svg>
      <Overview
        svg={svg}
        view={view}
        width={layout.width}
        height={layout.height}
        boxes={layout.boxes}
      />
    </section>
  );
}
