import type { SnapshotEntry } from "./commit-snapshot.ts";

// One side of a comparison: its files, and a way to read their bytes. Bytes are keyed by entry,
// since working-tree files with the same git id can differ on disk.
export type Snapshot = {
  entries: SnapshotEntry[];
  // How progress lines place it: "at a1b2c3d" or "in the working tree".
  where: string;
  readBytes(entries: readonly SnapshotEntry[]): Promise<Map<SnapshotEntry, Buffer>>;
};
