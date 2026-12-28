import { expect, test } from "vitest";
import type { FileChange } from "../core/model/change-model.ts";
import { buildTree, type TreeNode } from "./file-tree.ts";

const file = (path: string): FileChange => ({
  path,
  status: "changed",
  kind: "supported",
  notes: [],
  lines: { added: 1, removed: 0 },
  hunks: [],
  entities: [],
  consumers: [],
});

const shape = (nodes: TreeNode[]): unknown[] =>
  nodes.map((node) =>
    node.kind === "file" ? node.name : { [`${node.name} ${node.count}`]: shape(node.children) },
  );

test("a folder with one subfolder and no files merges into it", () => {
  expect(shape(buildTree([file("src/cart/a.ts"), file("src/cart/b.ts")]))).toEqual([
    { "src/cart/ 2": ["a.ts", "b.ts"] },
  ]);
});

test("folders come first, then files, each by name, with counts of the files below", () => {
  const tree = buildTree([file("z.ts"), file("src/b.ts"), file("a.ts"), file("src/lib/c.ts")]);
  expect(shape(tree)).toEqual([{ "src/ 2": [{ "lib/ 1": ["c.ts"] }, "b.ts"] }, "a.ts", "z.ts"]);
});
