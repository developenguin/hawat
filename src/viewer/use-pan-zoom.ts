import { type PointerEvent, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
const clamp = (scale: number) => Math.min(4, Math.max(0.2, scale));

// Drag to pan, wheel (or trackpad pinch) and two-finger pinch to zoom. `width` is the drawing's
// width in SVG units, which turns pointer pixels into SVG units.
export function usePanZoom(width: number) {
  const [view, setView] = useState<View>(fitted);
  const svg = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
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
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    },
    onPointerMove(event: PointerEvent<SVGSVGElement>) {
      const previous = pointers.current.get(event.pointerId);
      if (previous === undefined) return;
      const current = { x: event.clientX, y: event.clientY };
      // Captured only once the pointer moves, so a plain click still reaches what was clicked.
      if (Math.hypot(current.x - previous.x, current.y - previous.y) > 3) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (other === undefined) {
        const unit = width / Math.max(event.currentTarget.clientWidth, 1);
        setView((old) => ({
          ...old,
          x: old.x + (current.x - previous.x) * unit,
          y: old.y + (current.y - previous.y) * unit,
        }));
      } else {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(current.x - other.x, current.y - other.y);
        if (before > 0) setView((old) => ({ ...old, scale: clamp((old.scale * after) / before) }));
      }
      pointers.current.set(event.pointerId, current);
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
  return { view, fit: () => setView(fitted), svg, handlers };
}
