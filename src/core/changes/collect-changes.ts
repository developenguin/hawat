import type { UnlinkedFile } from "../model/change-model.ts";
import type { Snapshot } from "../snapshot/snapshot.ts";
import type { ReportProgress } from "../target/resolve-range.ts";
import type { Parsers } from "../parsing/parsers.ts";
import { describeChange } from "./describe-change.ts";
import { pairFiles } from "./pair-files.ts";

// Changed files between two snapshots, sorted by path (head path, else base path). Only changed
// files' bytes are read.
export async function collectFileChanges(
  base: Snapshot,
  head: Snapshot,
  parsers: Parsers,
  reportProgress: ReportProgress,
): Promise<UnlinkedFile[]> {
  reportProgress(
    `Reading ${base.entries.length} files ${base.where} and ${head.entries.length} files ${head.where} …`,
  );
  const pairs = pairFiles(base.entries, head.entries);
  reportProgress(`Comparing ${pairs.length} changed files …`);
  const baseBytes = await base.readBytes(
    pairs.flatMap((pair) => ("base" in pair ? [pair.base] : [])),
  );
  const headBytes = await head.readBytes(
    pairs.flatMap((pair) => ("head" in pair ? [pair.head] : [])),
  );
  return pairs.map((pair) =>
    describeChange(
      pair,
      (entry) => {
        const bytes = ("head" in pair && entry === pair.head ? headBytes : baseBytes).get(entry);
        if (bytes === undefined) throw new Error(`No content read for ${entry.path}`);
        return bytes;
      },
      parsers,
    ),
  );
}
