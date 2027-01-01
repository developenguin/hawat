import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useState } from "react";
import { clampLeft } from "./pane-widths.ts";

const keyStep = 16;

// What is drawn: the width cut down to the window, or the page's own proportions.
function draw(element: HTMLElement, width: number | undefined) {
  if (width === undefined) element.style.removeProperty("--left-width");
  else element.style.setProperty("--left-width", `${clampLeft(element.clientWidth, width)}px`);
}

// The width of the left column once the reader has moved the border; until then the page's own
// proportions apply. The left column is the container's first child.
export function usePaneWidths(container: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState<number | undefined>(undefined);

  // What the reader chose stays as it was; what is drawn is cut down to fit, and grows back when
  // the container does. A hidden container has no width and keeps what it drew.
  useEffect(() => {
    const element = container.current;
    if (element === null) return undefined;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth > 0) draw(element, width);
    });
    observer.observe(element);
    draw(element, width);
    return () => observer.disconnect();
  }, [container, width]);

  const measure = () => container.current?.firstElementChild?.getBoundingClientRect();

  return {
    // Mouse only: touch gestures aren't supported. While the mouse moves only the page's width
    // changes; the app's state is set when the button is released, so a big file isn't redrawn on
    // every move.
    startDrag: (event: MouseEvent) => {
      const element = container.current;
      const start = measure();
      if (event.button !== 0 || element === null || start === undefined) return;
      event.preventDefault();
      let current = start.width;
      const drag = (moved: globalThis.MouseEvent) => {
        current = clampLeft(element.clientWidth, moved.clientX - start.left);
        element.style.setProperty("--left-width", `${current}px`);
      };
      const stop = () => {
        removeEventListener("mousemove", drag);
        removeEventListener("mouseup", stop);
        setWidth(current);
      };
      addEventListener("mousemove", drag);
      addEventListener("mouseup", stop);
    },
    keys: (event: KeyboardEvent) => {
      const element = container.current;
      const start = measure();
      const plain = !(event.altKey || event.ctrlKey || event.metaKey);
      if (!plain || element === null || start === undefined) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const step = event.key === "ArrowRight" ? keyStep : -keyStep;
      setWidth(clampLeft(element.clientWidth, start.width + step));
    },
  };
}
