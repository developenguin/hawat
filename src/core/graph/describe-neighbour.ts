import { classifySides } from "../changes/classify-sides.ts";
import type { NeighbourFile } from "../model/change-model.ts";
import type { Parsers } from "../parsing/parsers.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import { decodeText } from "../snapshot/decode.ts";

// An unchanged file next to a changed one, with its content at head (R21). Classified like a
// changed file; lockfiles and binary files carry no content.
export function describeNeighbour(
  entry: SnapshotEntry,
  bytes: Buffer,
  parsers: Parsers,
): NeighbourFile {
  const text = decodeText(bytes);
  const { kind, language, analyses } = classifySides(
    entry.path,
    [{ mode: entry.mode, text }],
    parsers,
  );
  if (text === undefined || kind === "lockfile") return { path: entry.path, kind };
  return {
    path: entry.path,
    kind,
    ...(kind === "supported" && language !== undefined && { language }),
    head: { text, highlights: kind === "supported" ? (analyses[0]?.highlights ?? []) : [] },
  };
}
