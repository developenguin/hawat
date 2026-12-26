import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

export type View = { x: number; y: number; scale: number };
const fitted: View = { x: 0, y: 0, scale: 1 };
// A large drawing is fitted very small, so the limit is how large it gets on screen: pixels per
// drawing unit.
const largestOnScreen = 3;
// A press that moves less than this is a click, and still reaches what was clicked.
const dragDistance = 3;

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
        const scale = Math.min(largest, Math.max(0.2, current.scale * factor));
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
