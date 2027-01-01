import type { MarkerId } from "./statuses.ts";

// A rounded square; its line is solid, dashed or dotted by status, so the shape carries it too.
const frame = "M6 2h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z";
const glyphs = {
  new: "M10 6v8M6 10h8",
  changed: "M5.5 11.5C7 8 8.5 8 10 10s3 2 4.5-1.5",
  removed: "M6 10h8",
  renamed: "M5.5 10h9M11 6.5l3.5 3.5-3.5 3.5",
} as const;

const drawn = (id: MarkerId): id is keyof typeof glyphs => id in glyphs;

// A status drawn as a picture. It is decoration for screen readers: every use shows the label too,
// or names the status itself. Draws nothing for a status without a picture.
export function StatusIcon({
  id,
  x,
  y,
  size,
}: {
  id: MarkerId;
  x?: number;
  y?: number;
  size?: number;
}) {
  if (id !== "breaking" && !drawn(id)) return null;
  const shapes = (
    <>
      {id === "breaking" ? (
        <>
          <path className="icon-solid" d="M10 2 19 18H1z" />
          <path className="icon-knockout" d="M10 8v4.5M10 15.2v.3" />
        </>
      ) : (
        <>
          <path className="icon-frame" d={frame} />
          {drawn(id) ? <path className="icon-glyph" d={glyphs[id]} /> : null}
        </>
      )}
    </>
  );
  // On the map a plain group: Firefox mismeasures a picture nested inside another.
  if (x !== undefined && y !== undefined && size !== undefined) {
    return (
      <g
        className={`icon icon-${id}`}
        aria-hidden="true"
        transform={`translate(${x} ${y}) scale(${size / 20})`}
      >
        {shapes}
      </g>
    );
  }
  return (
    <svg className={`icon icon-${id}`} viewBox="0 0 20 20" aria-hidden="true">
      {shapes}
    </svg>
  );
}
