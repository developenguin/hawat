import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useState } from "react";
import { dragLeft, dragRight, fitWidths, type Widths } from "./pane-widths.ts";

export type Border = "left" | "right";
const keyStep = 16;

const move = (border: Border, total: number, current: Widths, x: number, edge: number) =>
  border === "left"
    ? dragLeft(total, current, x - edge)
    : dragRight(total, current, edge + total - x);

// What is drawn: the widths cut down to the window, or the page's own proportions.
function draw(element: HTMLElement, widths: Widths | undefined) {
  if (widths === undefined) {
    element.style.removeProperty("--left-width");
    element.style.removeProperty("--right-width");
    return;
  }
  const fitted = fitWidths(element.clientWidth, widths);
  element.style.setProperty("--left-width", `${fitted.left}px`);
  element.style.setProperty("--right-width", `${fitted.right}px`);
}

// Only the side that was moved is saved, so the other keeps what the user gave it even while the
// window is too small to draw it.
const keepOther = (border: Border, moved: Widths, stored: Widths | undefined): Widths => {
  if (stored === undefined) return moved;
  return border === "left"
    ? { left: moved.left, right: stored.right }
    : { left: stored.left, right: moved.right };
};

// Widths of the left and right panes once the user has moved a border; until then the page's own
// proportions apply. They are set as CSS variables on the container. The panes are its first three
// children, left to right.
export function usePaneWidths(container: RefObject<HTMLElement | null>) {
  const [widths, setWidths] = useState<Widths | undefined>(undefined);

  // What the user chose stays as it was; what is drawn is cut down to fit the window, and grows
  // back when the window does.
  useEffect(() => {
    const element = container.current;
    if (element === null) return undefined;
    const redraw = () => draw(element, widths);
    redraw();
    addEventListener("resize", redraw);
    return () => removeEventListener("resize", redraw);
  }, [container, widths]);

  const measure = (): { total: number; current: Widths } | undefined => {
    const element = container.current;
    const left = element?.querySelector(":scope > :nth-child(1)")?.getBoundingClientRect().width;
    const right = element?.querySelector(":scope > :nth-child(3)")?.getBoundingClientRect().width;
    if (element === null || left === undefined || right === undefined) return undefined;
    return { total: element.clientWidth, current: { left, right } };
  };

  return {
    // Mouse only: touch gestures aren't supported. While the mouse moves only the page's widths
    // change; the app's state is set when the button is released, so a big file isn't redrawn on
    // every move.
    startDrag: (border: Border) => (event: MouseEvent) => {
      const element = container.current;
      const start = measure();
      if (event.button !== 0 || element === null || start === undefined) return;
      event.preventDefault();
      const edge = element.getBoundingClientRect().left;
      let current = start.current;
      const drag = (moved: globalThis.MouseEvent) => {
        current = move(border, start.total, current, moved.clientX, edge);
        element.style.setProperty("--left-width", `${current.left}px`);
        element.style.setProperty("--right-width", `${current.right}px`);
      };
      const stop = () => {
        removeEventListener("mousemove", drag);
        removeEventListener("mouseup", stop);
        setWidths(keepOther(border, current, widths));
      };
      addEventListener("mousemove", drag);
      addEventListener("mouseup", stop);
    },
    keys: (border: Border) => (event: KeyboardEvent) => {
      const start = measure();
      const plain = !(event.altKey || event.ctrlKey || event.metaKey);
      if (!plain || start === undefined) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      const grow = border === "left" ? direction : -direction;
      const base = start.current;
      const moved =
        border === "left"
          ? dragLeft(start.total, base, base.left + grow * keyStep)
          : dragRight(start.total, base, base.right + grow * keyStep);
      setWidths(keepOther(border, moved, widths));
    },
  };
}
