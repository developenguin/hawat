import { compareUtf8 } from "./compare.ts";

export type Folder = { path: string; name: string; folders: Folder[]; files: string[] };

// Folders by path; a folder with one subfolder and no files merges into it (`src/cart/`).
export function buildFolders(paths: readonly string[]): Folder {
  const root: Folder = { path: "", name: "", folders: [], files: [] };
  for (const path of paths.toSorted(compareUtf8)) {
    const parts = path.split("/");
    let folder = root;
    for (const [index, part] of parts.slice(0, -1).entries()) {
      const folderPath = `${parts.slice(0, index + 1).join("/")}/`;
      let next = folder.folders.find((child) => child.path === folderPath);
      if (next === undefined) {
        next = { path: folderPath, name: `${part}/`, folders: [], files: [] };
        folder.folders.push(next);
      }
      folder = next;
    }
    folder.files.push(path);
  }
  return { ...root, folders: root.folders.map(merge) };
}

function merge(folder: Folder): Folder {
  const folders = folder.folders.map(merge);
  const only = folders.length === 1 && folder.files.length === 0 ? folders[0] : undefined;
  return only === undefined
    ? { ...folder, folders }
    : { ...only, name: `${folder.name}${only.name}` };
}

export function allFolderPaths(folder: Folder): string[] {
  return folder.folders.flatMap((child) => [child.path, ...allFolderPaths(child)]);
}

export function descendantPaths(folder: Folder, path: string): string[] {
  const found = (current: Folder): Folder | undefined =>
    current.path === path
      ? current
      : current.folders.map(found).find((candidate) => candidate !== undefined);
  const start = found(folder);
  return start === undefined ? [] : [start.path, ...allFolderPaths(start)];
}
