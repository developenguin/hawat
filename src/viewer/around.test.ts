import { expect, test } from "vitest";
import type { FileChange } from "../core/model/change-model.ts";
import { around } from "./around.ts";

const file = (path: string, status: FileChange["status"], previousPath?: string): FileChange => ({
  path,
  status,
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [],
  consumers: [],
  ...(previousPath === undefined ? {} : { previousPath }),
});

const gone = file("gone.ts", "removed");
const made = file("new.ts", "renamed", "old.ts");
const model = {
  files: [gone, made],
  graph: {
    base: [
      { from: "gone.ts", to: "old.ts" },
      { from: "gone.ts", to: "a.ts" },
    ],
    head: [{ from: "new.ts", to: "z.ts" }],
  },
};

test("changed files come first on both sides, then by path", () => {
  const sides = around(model, { kind: "file", file: made }, ["b.ts", "a.ts", "gone.ts", "a.ts"]);
  expect(sides).toEqual({ users: ["gone.ts", "a.ts", "b.ts"], imports: ["z.ts"] });
});

test("a removed file's imports come from base, a renamed one under its new path", () => {
  expect(around(model, { kind: "file", file: gone }, undefined)).toEqual({
    users: undefined,
    imports: ["new.ts", "a.ts"],
  });
});

test("an unchanged file keeps the links only one side has", () => {
  const selected = {
    kind: "neighbour" as const,
    neighbour: { path: "a.ts", kind: "supported" as const },
  };
  expect(around(model, selected, undefined)).toEqual({ users: ["gone.ts"], imports: [] });
});
