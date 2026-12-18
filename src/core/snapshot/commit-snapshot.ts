import type { GitRepository } from "../git/git-repository.ts";
import { compareUtf8 } from "../sorting.ts";

export const symlinkMode = "120000";
export const gitlinkMode = "160000";

export type SnapshotEntry = { path: string; mode: string; objectId: string };

export async function listCommitFiles(
  repository: GitRepository,
  commit: string,
): Promise<SnapshotEntry[]> {
  const output = await repository.runOrThrow(["ls-tree", "-r", "-z", "--full-tree", commit]);
  return output
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const tabIndex = line.indexOf("\t");
      const [mode = "", , objectId = ""] = line.slice(0, tabIndex).split(" ");
      return { path: line.slice(tabIndex + 1), mode, objectId };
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
