import type { FileSystem } from "../file-system.ts";
import { nameFromBytes, nameToBytes, splitNul } from "../git/file-names.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { problems } from "../problems.ts";
import { compareUtf8 } from "../sorting.ts";
import { gitlinkMode, readEntryBytes, type SnapshotEntry, symlinkMode } from "./commit-snapshot.ts";
import type { Snapshot } from "./snapshot.ts";

const nestedRepositoryText = Buffer.from("Untracked nested repository");
const hawatFolder = ".hawat/";

// A listed path becomes a ready entry (plus its bytes when git has none), or a regular file whose
// id git computes in one batch.
type Located = {
  entry?: SnapshotEntry;
  inStore?: true;
  bytes?: [string, Buffer][];
  regular?: { path: string; mode: string };
};

type IndexEntry = { mode: string; objectId: string; stage: number };

// The working tree as git sees it: tracked files that still exist plus untracked files git
// doesn't ignore, never anything under .hawat/. A file whose git id (filters applied) equals one
// of `comparisonEntries` is read from the object store, so line-ending filters don't make
// unchanged files look changed; other files are read from disk as they are.
export async function workingTreeSnapshot(
  repository: GitRepository,
  fileSystem: FileSystem,
  comparisonEntries: readonly SnapshotEntry[],
): Promise<Snapshot> {
  const index = await readIndex(repository);
  const [firstUnmerged] = [...index]
    .filter(([, entry]) => entry.stage > 0)
    .map(([path]) => path)
    .toSorted(compareUtf8);
  if (firstUnmerged !== undefined) throw problems.conflictInProgress(firstUnmerged);

  const deleted = new Set(await listPaths(repository, ["--deleted"]));
  const listed = (
    await listPaths(repository, ["--cached", "--others", "--exclude-standard"])
  ).filter((path) => !deleted.has(path) && !path.startsWith(hawatFolder));
  const fileMode = await usesFileMode(repository);

  const root = repository.rootDirectory;
  const onDisk = (path: string) => diskPath(root, path);
  const located = await Promise.all(
    listed.map(async (listedPath): Promise<Located> => {
      const path = listedPath.replace(/\/$/, "");
      const tracked = index.get(path);
      if (tracked?.mode === gitlinkMode) {
        return { entry: { path, mode: gitlinkMode, objectId: tracked.objectId } };
      }
      if (listedPath.endsWith("/"))
        return syntheticFile(repository, path, gitlinkMode, nestedRepositoryText);
      const { kind, executable } = await fileSystem.kindOf(onDisk(path));
      if (kind === "missing") {
        // Skip-worktree files (sparse checkouts) stay as the index has them.
        return tracked === undefined
          ? {}
          : { entry: { path, mode: tracked.mode, objectId: tracked.objectId }, inStore: true };
      }
      if (kind === "symlink") {
        const target = await fileSystem.readLink(onDisk(path));
        return syntheticFile(repository, path, symlinkMode, target);
      }
      if (kind !== "file") return {};
      const mode = fileMode ? (executable ? "100755" : "100644") : (tracked?.mode ?? "100644");
      return { regular: { path, mode } };
    }),
  );
  const regularFiles = located.flatMap((file) => file.regular ?? []);
  const readable = await Promise.all(
    regularFiles.map((file) => fileSystem.isReadable(onDisk(file.path))),
  );
  const unreadable = regularFiles.find((_file, position) => !readable[position]);
  if (unreadable !== undefined) throw problems.cannotRead(unreadable.path);
  const ids = await hashFiles(
    repository,
    regularFiles.map((file) => file.path),
  );
  const entries = [
    ...located.flatMap((file) => file.entry ?? []),
    ...regularFiles.map((file, position) => ({ ...file, objectId: ids[position] ?? "" })),
  ];
  const syntheticBytes = new Map(located.flatMap((file) => file.bytes ?? []));

  const storedIds = new Set([
    ...comparisonEntries.map((entry) => entry.objectId),
    ...located.flatMap((file) => (file.inStore && file.entry ? [file.entry.objectId] : [])),
  ]);
  return {
    entries: entries.toSorted((first, second) => compareUtf8(first.path, second.path)),
    where: "in the working tree",
    readBytes: async (wanted) => {
      const fromStore = await readEntryBytes(
        repository,
        wanted.filter(
          (entry) =>
            !syntheticBytes.has(entry.objectId) &&
            (entry.mode === gitlinkMode || storedIds.has(entry.objectId)),
        ),
      );
      const contents = await Promise.all(
        wanted.map(
          async (entry) =>
            syntheticBytes.get(entry.objectId) ??
            fromStore.get(entry.objectId) ??
            (await readFromDisk(fileSystem, root, entry.path)),
        ),
      );
      return new Map(
        wanted.map((entry, position) => [entry, contents[position] ?? Buffer.alloc(0)]),
      );
    },
  };
}

async function readFromDisk(fileSystem: FileSystem, root: string, path: string) {
  try {
    return await fileSystem.readFile(diskPath(root, path));
  } catch {
    throw problems.cannotRead(path);
  }
}

function diskPath(root: string, path: string): Buffer {
  return Buffer.concat([Buffer.from(`${root}/`), nameToBytes(path)]);
}

async function listPaths(repository: GitRepository, options: string[]): Promise<string[]> {
  const output = await repository.runOrThrow(["ls-files", "-z", ...options]);
  return [...new Set(splitNul(output).map(nameFromBytes))];
}

async function readIndex(repository: GitRepository): Promise<Map<string, IndexEntry>> {
  const output = await repository.runOrThrow(["ls-files", "-z", "--stage"]);
  const index = new Map<string, IndexEntry>();
  for (const record of splitNul(output)) {
    const tabIndex = record.indexOf("\t");
    const [mode = "", objectId = "", stage = "0"] = record.toString("utf8", 0, tabIndex).split(" ");
    const path = nameFromBytes(record.subarray(tabIndex + 1));
    // An unmerged path has several entries; any of them marks it.
    if (!index.has(path) || Number(stage) > 0)
      index.set(path, { mode, objectId, stage: Number(stage) });
  }
  return index;
}

async function usesFileMode(repository: GitRepository): Promise<boolean> {
  const result = await repository.run(["config", "--bool", "core.fileMode"]);
  return result.stdout.toString("utf8").trim() !== "false";
}

async function hashText(repository: GitRepository, text: Buffer): Promise<string> {
  const output = await repository.runOrThrow(["hash-object", "--stdin"], text);
  return output.toString("utf8").trim();
}

// `git hash-object --stdin-paths` applies the clean filters of .gitattributes and core.autocrlf
// but doesn't write objects.
async function hashFiles(repository: GitRepository, paths: readonly string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const output = await repository.runOrThrow(
    ["hash-object", "--stdin-paths"],
    Buffer.concat(paths.flatMap((path) => [asLine(nameToBytes(path)), Buffer.from("\n")])),
  );
  const ids = output.toString("utf8").split("\n").filter(Boolean);
  if (ids.length !== paths.length) throw new Error("git hash-object returned an id per path");
  return ids;
}

const escapes: Record<string, string> = { '"': '\\"', "\\": "\\\\", "\n": "\\n", "\r": "\\r" };

// A name as one line of `--stdin-paths` input. git takes a line starting with a quote as a quoted
// name and drops a trailing carriage return, so such names, and any with a newline, are quoted.
// latin1 keeps every byte as it is.
function asLine(name: Buffer): Buffer {
  const text = name.toString("latin1");
  if (!/^"|\n|\r$/.test(text)) return name;
  const quoted = text.replaceAll(/["\\\n\r]/g, (character) => escapes[character] ?? character);
  return Buffer.from(`"${quoted}"`, "latin1");
}

async function syntheticFile(
  repository: GitRepository,
  path: string,
  mode: string,
  bytes: Buffer,
): Promise<Located> {
  const objectId = await hashText(repository, bytes);
  return { entry: { path, mode, objectId }, bytes: [[objectId, bytes]] };
}
