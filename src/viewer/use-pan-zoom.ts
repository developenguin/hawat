import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
const clamp = (scale: number) => Math.min(4, Math.max(0.2, scale));
// A press that moves less than this is a click, and still reaches what was clicked.
const dragDistance = 3;

type Drag = { x: number; y: number; startX: number; startY: number; captured: boolean };

// Drag to pan, wheel (or trackpad pinch) to zoom. `width` is the drawing's width in SVG units,
// which turns pointer pixels into SVG units.
export function usePanZoom(width: number) {
  const [view, setView] = useState<View>(fitted);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  useEffect(() => {
    const element = svg.current;
    if (element === null) return undefined;
    const zoom = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
      setView((current) => ({ ...current, scale: clamp(current.scale * factor) }));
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
      const unit = width / Math.max(event.currentTarget.clientWidth, 1);
      setView((old) => ({
        ...old,
        x: old.x + (x - current.x) * unit,
        y: old.y + (y - current.y) * unit,
      }));
      current.x = x;
      current.y = y;
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
  // Moves the drawing so the point (x, y) is in the middle of the drawing.
  const center = useCallback(
    (x: number, y: number, drawingWidth: number, drawingHeight: number) => {
      setView((old) => ({
        ...old,
        x: drawingWidth / 2 - x * old.scale,
        y: drawingHeight / 2 - y * old.scale,
      }));
    },
    [],
  );
  return { view, fit: () => setView(fitted), center, svg, handlers };
}
