import { access, constants, lstat, readFile, readlink } from "node:fs/promises";

export type FileKind = "file" | "symlink" | "other";

// The part of the file system the working-tree snapshot reads, injected so tests can fake it.
export type FileSystem = {
  kindOf(path: string): Promise<{ kind: FileKind; executable: boolean }>;
  isReadable(path: string): Promise<boolean>;
  readFile(path: string): Promise<Buffer>;
  readLink(path: string): Promise<string>;
};

export const nodeFileSystem: FileSystem = {
  async kindOf(path) {
    const stats = await lstat(path);
    const kind = stats.isSymbolicLink() ? "symlink" : stats.isFile() ? "file" : "other";
    return { kind, executable: (stats.mode & 0o100) !== 0 };
  },
  isReadable: (path) =>
    access(path, constants.R_OK).then(
      () => true,
      () => false,
    ),
  readFile: (path) => readFile(path),
  readLink: (path) => readlink(path),
};
