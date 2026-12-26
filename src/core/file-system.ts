import { access, constants, lstat, readFile, readlink } from "node:fs/promises";

export type FileKind = "file" | "symlink" | "missing" | "other";

// The part of the file system the working-tree snapshot reads, injected so tests can fake it.
export type FileSystem = {
  kindOf(path: string | Buffer): Promise<{ kind: FileKind; executable: boolean }>;
  isReadable(path: string | Buffer): Promise<boolean>;
  readFile(path: string | Buffer): Promise<Buffer>;
  readLink(path: string | Buffer): Promise<Buffer>;
};

export const nodeFileSystem: FileSystem = {
  async kindOf(path) {
    const stats = await lstat(path).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") return undefined;
      throw error;
    });
    if (stats === undefined) return { kind: "missing", executable: false };
    const kind = stats.isSymbolicLink() ? "symlink" : stats.isFile() ? "file" : "other";
    return { kind, executable: (stats.mode & 0o100) !== 0 };
  },
  isReadable: (path) =>
    access(path, constants.R_OK).then(
      () => true,
      () => false,
    ),
  readFile: (path) => readFile(path),
  readLink: (path) => readlink(path, { encoding: "buffer" }),
};
