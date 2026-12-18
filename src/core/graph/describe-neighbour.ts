import { isLockfile, isSpecialMode, languageOf } from "../changes/classify.ts";
import type { NeighbourFile } from "../model/change-model.ts";
import type { Parsers } from "../parsing/parsers.ts";
import { decodeText } from "../snapshot/decode.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";

// An unchanged file next to a changed one, with its content at head (R21). Classified like a
// changed file; lockfiles and binary files carry no content.
export function describeNeighbour(
  entry: SnapshotEntry,
  bytes: Buffer,
  parsers: Parsers,
): NeighbourFile {
  const text = decodeText(bytes);
  if (text === undefined) return { path: entry.path, kind: "binary" };
  if (isLockfile(entry.path) && !isSpecialMode(entry.mode))
    return { path: entry.path, kind: "lockfile" };
  const language = languageOf(entry.path);
  const analysis =
    language === undefined || isSpecialMode(entry.mode) || !parsers.hasGrammar(language)
      ? undefined
      : parsers.analyse(language, text);
  const plain = { path: entry.path, head: { text, highlights: [] } };
  if (language === undefined || isSpecialMode(entry.mode)) return { ...plain, kind: "other" };
  if (!parsers.hasGrammar(language)) return { ...plain, kind: "supported", language };
  if (analysis === undefined) return { ...plain, kind: "other" };
  return {
    path: entry.path,
    kind: "supported",
    language,
    head: { text, highlights: analysis.highlights },
  };
}
