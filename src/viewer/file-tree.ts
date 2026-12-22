import type { FileChange } from "../core/model/change-model.ts";
import { compareUtf8 } from "./compare.ts";

export type TreeNode =
  | { kind: "folder"; name: string; count: number; children: TreeNode[] }
  | { kind: "file"; name: string; file: FileChange };

type Folder = Extract<TreeNode, { kind: "folder" }>;

const byName = (first: TreeNode, second: TreeNode) =>
  first.kind === second.kind
    ? compareUtf8(first.name, second.name)
    : first.kind === "folder"
      ? -1
      : 1;

// A folder with one subfolder and no files merges into it (`src/cart/` rather than `src/` › `cart/`).
function compress(folder: Folder): Folder {
  const children = folder.children.map((child) =>
    child.kind === "folder" ? compress(child) : child,
  );
  const only = children.length === 1 ? children[0] : undefined;
  if (only?.kind === "folder") return { ...only, name: `${folder.name}${only.name}` };
  return { ...folder, children: children.toSorted(byName) };
}

// Folders first, then files, each by name; counts are the changed files below a folder.
export function buildTree(files: readonly FileChange[]): TreeNode[] {
  const root: Folder = { kind: "folder", name: "", count: 0, children: [] };
  for (const file of files) {
    const parts = file.path.split("/");
    let folder = root;
    for (const part of parts.slice(0, -1)) {
      const name = `${part}/`;
      let next = folder.children.find(
        (child): child is Folder => child.kind === "folder" && child.name === name,
      );
      if (next === undefined) {
        next = { kind: "folder", name, count: 0, children: [] };
        folder.children.push(next);
      }
      next.count += 1;
      folder = next;
    }
    folder.children.push({ kind: "file", name: parts.at(-1) ?? file.path, file });
  }
  return root.children
    .map((child) => (child.kind === "folder" ? compress(child) : child))
    .toSorted(byName);
}

// The changed files in the order the Files list shows them.
export function fileOrder(files: readonly FileChange[]): string[] {
  const walk = (nodes: TreeNode[]): string[] =>
    nodes.flatMap((node) => (node.kind === "file" ? [node.file.path] : walk(node.children)));
  return walk(buildTree(files));
}
