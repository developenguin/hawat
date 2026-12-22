import { type PointerEvent, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
const clamp = (scale: number) => Math.min(4, Math.max(0.2, scale));

// Drag to pan, wheel (or trackpad pinch) to zoom. `width` is the drawing's width in SVG units,
// which turns pointer pixels into SVG units.
export function usePanZoom(width: number) {
  const [view, setView] = useState<View>(fitted);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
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
      drag.current = { x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: PointerEvent<SVGSVGElement>) {
      const start = drag.current;
      if (start === null) return;
      const unit = width / Math.max(event.currentTarget.clientWidth, 1);
      drag.current = { x: event.clientX, y: event.clientY };
      setView((old) => ({
        ...old,
        x: old.x + (event.clientX - start.x) * unit,
        y: old.y + (event.clientY - start.y) * unit,
      }));
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };
  return { view, fit: () => setView(fitted), svg, handlers };
}
