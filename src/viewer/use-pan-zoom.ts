import { type PointerEvent, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
const clamp = (scale: number) => Math.min(4, Math.max(0.2, scale));
// A press that moves less than this is a click, and still reaches what was clicked.
const dragDistance = 3;

type Pointer = { x: number; y: number; startX: number; startY: number; captured: boolean };

// Drag to pan, wheel (or trackpad pinch) and two-finger pinch to zoom. `width` is the drawing's
// width in SVG units, which turns pointer pixels into SVG units.
export function usePanZoom(width: number) {
  const [view, setView] = useState<View>(fitted);
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, Pointer>());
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
  const release = (event: PointerEvent) => {
    pointers.current.delete(event.pointerId);
  };
  const handlers = {
    onPointerDown(event: PointerEvent<SVGSVGElement>) {
      const { clientX: x, clientY: y } = event;
      pointers.current.set(event.pointerId, { x, y, startX: x, startY: y, captured: false });
    },
    onPointerMove(event: PointerEvent<SVGSVGElement>) {
      const previous = pointers.current.get(event.pointerId);
      if (previous === undefined) return;
      const [x, y] = [event.clientX, event.clientY];
      if (!previous.captured) {
        if (Math.hypot(x - previous.startX, y - previous.startY) <= dragDistance) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        previous.captured = true;
      }
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (other === undefined) {
        const unit = width / Math.max(event.currentTarget.clientWidth, 1);
        setView((old) => ({
          ...old,
          x: old.x + (x - previous.x) * unit,
          y: old.y + (y - previous.y) * unit,
        }));
      } else {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(x - other.x, y - other.y);
        if (before > 0) setView((old) => ({ ...old, scale: clamp((old.scale * after) / before) }));
      }
      previous.x = x;
      previous.y = y;
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
  return { view, fit: () => setView(fitted), svg, handlers };
}
