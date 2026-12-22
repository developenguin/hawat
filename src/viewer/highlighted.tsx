import type { Segment } from "./highlight.ts";

// A segment's position in its line names it, so the same text twice in a line keeps distinct keys.
function withOffsets(segments: readonly Segment[]) {
  let at = 0;
  return segments.map((segment) => {
    const keyed = { ...segment, at };
    at += segment.text.length;
    return keyed;
  });
}

export function Highlighted({ segments }: { segments: readonly Segment[] }) {
  return withOffsets(segments).map((segment) => (
    <span
      key={segment.at}
      className={segment.category === undefined ? undefined : `syn-${segment.category}`}
    >
      {segment.text}
    </span>
  ));
}
