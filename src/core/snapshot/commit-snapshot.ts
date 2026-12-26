import { nameFromBytes, splitNul } from "../git/file-names.ts";
import type { GitRepository } from "../git/git-repository.ts";
import type { Snapshot } from "./snapshot.ts";
import { compareUtf8 } from "../sorting.ts";

export const symlinkMode = "120000";
export const gitlinkMode = "160000";

export type SnapshotEntry = { path: string; mode: string; objectId: string };

export async function listCommitFiles(
  repository: GitRepository,
  commit: string,
): Promise<SnapshotEntry[]> {
  const output = await repository.runOrThrow(["ls-tree", "-r", "-z", "--full-tree", commit]);
  return splitNul(output)
    .map((record) => {
      const tabIndex = record.indexOf("\t");
      const [mode = "", , objectId = ""] = record.toString("utf8", 0, tabIndex).split(" ");
      return { path: nameFromBytes(record.subarray(tabIndex + 1)), mode, objectId };
    })
    .toSorted((first, second) => compareUtf8(first.path, second.path));
}

export async function readObjects(
  repository: GitRepository,
  objectIds: readonly string[],
): Promise<Map<string, Buffer>> {
  const uniqueIds = [...new Set(objectIds)];
  const contents = new Map<string, Buffer>();
  if (uniqueIds.length === 0) return contents;

  const output = await repository.runOrThrow(["cat-file", "--batch"], `${uniqueIds.join("\n")}\n`);
  let offset = 0;
  while (offset < output.length) {
    const headerEnd = output.indexOf(0x0a, offset);
    const [objectId = "", type = "", size = ""] = output
      .subarray(offset, headerEnd)
      .toString("utf8")
      .split(" ");
    if (type === "missing") throw new Error(`Object ${objectId} is missing from the repository`);
    const contentStart = headerEnd + 1;
    const contentEnd = contentStart + Number(size);
    contents.set(objectId, output.subarray(contentStart, contentEnd));
    offset = contentEnd + 1;
  }
  return contents;
}

// Bytes by object id. A submodule's id names a commit in another repository, so it never goes
// to cat-file: its text is a fixed line.
export async function readEntryBytes(
  repository: GitRepository,
  entries: readonly SnapshotEntry[],
): Promise<Map<string, Buffer>> {
  const blobs = entries.filter((entry) => entry.mode !== gitlinkMode);
  const contents = await readObjects(
    repository,
    blobs.map((entry) => entry.objectId),
  );
  for (const entry of entries) {
    if (entry.mode === gitlinkMode) {
      contents.set(entry.objectId, Buffer.from(`Subproject commit ${entry.objectId}`));
    }
  }
  return contents;
}

export async function commitSnapshot(repository: GitRepository, commit: string): Promise<Snapshot> {
  return {
    entries: await listCommitFiles(repository, commit),
    where: `at ${commit.slice(0, 7)}`,
    readBytes: async (entries) => {
      const contents = await readEntryBytes(repository, entries);
      return new Map(
        entries.map((entry) => [entry, contents.get(entry.objectId) ?? Buffer.alloc(0)]),
      );
    },
  };
}
