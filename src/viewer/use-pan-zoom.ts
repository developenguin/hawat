import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
// A large drawing is fitted very small, so the limit is how large it gets on screen: pixels per
// drawing unit.
const largestOnScreen = 3;
// A press that moves less than this is a click, and still reaches what was clicked.
const dragDistance = 3;

type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Drag = { x: number; y: number; startX: number; startY: number; captured: boolean };

// Drag to pan, wheel (or trackpad pinch) to zoom towards the pointer.
export function usePanZoom() {
  const [view, setView] = useState<View>(fitted);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  useEffect(() => {
    const element = svg.current;
    if (element === null) return undefined;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      // Null only while the drawing isn't shown.
      const screen = element.getScreenCTM();
      if (screen === null) return;
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      const largest = Math.max(1, largestOnScreen / screen.a);
      const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(screen.inverse());
      setView((current) => {
        // A closed folder can leave the zoom under the smallest step; that must not enlarge the map.
        const smallest = Math.min(0.2, current.scale);
        // A larger window can leave the zoom over the limit; that must not shrink the map.
        const upper = Math.max(largest, current.scale);
        const stepped = Math.min(upper, Math.max(smallest, current.scale * factor));
        // Steps in and back out don't multiply back to exactly 1.
        const scale = Math.abs(stepped - 1) < 0.001 ? 1 : stepped;
        const grown = scale / current.scale;
        return {
          scale,
          x: pointer.x - (pointer.x - current.x) * grown,
          y: pointer.y - (pointer.y - current.y) * grown,
        };
      });
    };
    element.addEventListener("wheel", zoom, { passive: false });
    return () => element.removeEventListener("wheel", zoom);
  }, []);
  const release = () => {
    drag.current = null;
  };
  const handlers = {
    onPointerDown(event: PointerEvent<SVGSVGElement>) {
      const { clientX: x, clientY: y } = event;
      drag.current = { x, y, startX: x, startY: y, captured: false };
    },
    onPointerMove(event: PointerEvent<SVGSVGElement>) {
      const current = drag.current;
      if (current === null) return;
      const [x, y] = [event.clientX, event.clientY];
      if (!current.captured) {
        if (Math.hypot(x - current.startX, y - current.startY) <= dragDistance) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        current.captured = true;
      }
      const unit = 1 / (event.currentTarget.getScreenCTM()?.a ?? 1);
      // Read now: React may run the update after `current` has moved on.
      const [movedX, movedY] = [(x - current.x) * unit, (y - current.y) * unit];
      setView((old) => ({ ...old, x: old.x + movedX, y: old.y + movedY }));
      current.x = x;
      current.y = y;
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
  const fit = useCallback(() => setView(fitted), []);
  // Moves the drawing so the point (x, y) is in the middle, no smaller than readable size.
  const center = useCallback(
    (x: number, y: number, drawingWidth: number, drawingHeight: number) => {
      const pane = svg.current?.getBoundingClientRect();
      // Pixels per drawing unit when fitted; 0 while the drawing isn't shown.
      const across = pane ? Math.min(pane.width / drawingWidth, pane.height / drawingHeight) : 0;
      setView((old) => {
        // Under three quarters of its size, text is too small to read.
        const small = across > 0 && old.scale * across < 0.75;
        const scale = small ? 1 / across : old.scale;
        return { scale, x: drawingWidth / 2 - x * scale, y: drawingHeight / 2 - y * scale };
      });
    },
    [],
  );
  // A drawing of another size is fitted at another scale. This keeps a zoomed map at its
  // size on screen, with the drawing point `from` staying where it was, now at `to`.
  const keepInPlace = useCallback((before: Size, after: Size, from: Point, to: Point) => {
    const element = svg.current;
    if (element === null) return;
    const pane = element.getBoundingClientRect();
    const fitOf = ({ width: across, height: down }: Size) => {
      const scale = Math.min(pane.width / across, pane.height / down);
      return { scale, x: (pane.width - across * scale) / 2, y: (pane.height - down * scale) / 2 };
    };
    const [old, next] = [fitOf(before), fitOf(after)];
    setView((current) => {
      // Without a zoom of the reader's own, the new drawing is simply fitted again.
      if (current.scale === 1) return fitted;
      if (!(old.scale > 0 && next.scale > 0)) return current;
      const onScreen = {
        x: old.x + old.scale * (current.x + current.scale * from.x),
        y: old.y + old.scale * (current.y + current.scale * from.y),
      };
      const scale = (current.scale * old.scale) / next.scale;
      return {
        scale,
        x: (onScreen.x - next.x) / next.scale - scale * to.x,
        y: (onScreen.y - next.y) / next.scale - scale * to.y,
      };
    });
  }, []);
  return { view, fit, center, keepInPlace, svg, handlers };
}
