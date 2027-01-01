import { type RefObject, useEffect, useState } from "react";
import type { Box } from "./map-layout.ts";
import type { View } from "./use-pan-zoom.ts";

// The whole map in a corner, with a frame around the part on screen. Only a picture.
export function Overview({
  svg,
  view,
  width,
  height,
  boxes,
}: {
  svg: RefObject<SVGSVGElement | null>;
  view: View;
  width: number;
  height: number;
  boxes: ReadonlyMap<string, Box>;
}) {
  const [pane, setPane] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const element = svg.current;
    if (element === null) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setPane(entry.contentRect);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [svg]);
  const across = Math.min(pane.width / width, pane.height / height);
  // Nothing to find your way in while all of the map is on screen.
  if (view.scale <= 1.01 || !(across > 0)) return null;
  const seen = { width: pane.width / across, height: pane.height / across };
  return (
    <svg className="overview" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {[...boxes].map(([id, box]) => (
        <rect key={id} x={box.x} y={box.y} width={box.width} height={box.height} />
      ))}
      <rect
        className="overview-frame"
        x={((width - seen.width) / 2 - view.x) / view.scale}
        y={((height - seen.height) / 2 - view.y) / view.scale}
        width={seen.width / view.scale}
        height={seen.height / view.scale}
      />
    </svg>
  );
}
