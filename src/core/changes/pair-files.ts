import { compareUtf8 } from "../sorting.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";

export type FilePair =
  | { status: "new"; head: SnapshotEntry }
  | { status: "removed"; base: SnapshotEntry }
  | { status: "changed" | "renamed"; base: SnapshotEntry; head: SnapshotEntry };

const contentKey = (entry: SnapshotEntry) => `${entry.mode} ${entry.objectId}`;

// Both lists are sorted by path; the result is sorted by head path, else base path. A removed and a new file with the same id and mode are a
// rename (ADR 0009); when several qualify they pair in path order.
export function pairFiles(
  base: readonly SnapshotEntry[],
  head: readonly SnapshotEntry[],
): FilePair[] {
  const baseByPath = new Map(base.map((entry) => [entry.path, entry]));
  const headPaths = new Set(head.map((entry) => entry.path));

  const removedByContent = new Map<string, SnapshotEntry[]>();
  for (const entry of base) {
    if (headPaths.has(entry.path)) continue;
    removedByContent.set(contentKey(entry), [
      ...(removedByContent.get(contentKey(entry)) ?? []),
      entry,
    ]);
  }

  const pairs: FilePair[] = [];
  const renamedSources = new Set<string>();
  for (const entry of head) {
    const before = baseByPath.get(entry.path);
    if (before === undefined) {
      const source = removedByContent.get(contentKey(entry))?.shift();
      if (source === undefined) {
        pairs.push({ status: "new", head: entry });
      } else {
        renamedSources.add(source.path);
        pairs.push({ status: "renamed", base: source, head: entry });
      }
    } else if (before.objectId !== entry.objectId || before.mode !== entry.mode) {
      pairs.push({ status: "changed", base: before, head: entry });
    }
  }
  for (const entry of base) {
    if (!headPaths.has(entry.path) && !renamedSources.has(entry.path)) {
      pairs.push({ status: "removed", base: entry });
    }
  }
  return pairs.toSorted((first, second) => compareUtf8(pathOf(first), pathOf(second)));
}

const pathOf = (pair: FilePair) => (pair.status === "removed" ? pair.base.path : pair.head.path);
