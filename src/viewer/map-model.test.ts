import { expect, test } from "vitest";
import type { ChangeModel, FileChange } from "../core/model/change-model.ts";
import { buildMap, visibleIn } from "./map-model.ts";

const file = (path: string, status: FileChange["status"], previousPath?: string): FileChange => ({
  path,
  ...(previousPath === undefined ? {} : { previousPath }),
  status,
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [],
  consumers: [],
});

const model = (parts: Partial<ChangeModel>): ChangeModel => ({
  schemaVersion: 2,
  hawatVersion: "0",
  buildHash: "",
  fingerprint: "",
  target: {
    kind: "range",
    base: { sha: "a", label: "a" },
    head: { sha: "b", label: "b" },
    local: false,
  },
  files: [],
  neighbours: [],
  graph: { base: [], head: [] },
  contracts: [],
  captures: [],
  ...parts,
});

test("a renamed file is one node and its base edges follow it", () => {
  const map = buildMap(
    model({
      files: [file("b.ts", "renamed", "a.ts")],
      neighbours: [{ path: "user.ts", kind: "supported" }],
      graph: { base: [{ from: "user.ts", to: "a.ts" }], head: [{ from: "user.ts", to: "b.ts" }] },
    }),
  );
  expect(map.nodes.map((node) => node.id)).toEqual(["b.ts", "user.ts"]);
  expect(map.edges).toEqual([{ from: "user.ts", to: "b.ts", inBase: true, inHead: true }]);
});

test("a state shows the files that exist in it, and a neighbour only with a connection", () => {
  const map = buildMap(
    model({
      files: [file("old.ts", "removed"), file("new.ts", "new")],
      neighbours: [
        { path: "user.ts", kind: "supported" },
        { path: "loner.ts", kind: "supported" },
      ],
      graph: {
        base: [{ from: "user.ts", to: "old.ts" }],
        head: [{ from: "user.ts", to: "new.ts" }],
      },
    }),
  );
  const ids = (state: "base" | "head") => visibleIn(map, state).nodes.map((node) => node.id);
  expect(ids("base")).toEqual(["old.ts", "user.ts"]);
  expect(ids("head")).toEqual(["new.ts", "user.ts"]);
});

test("the order of the model's files and edges doesn't change the map", () => {
  const files = [file("b.ts", "changed"), file("a.ts", "changed")];
  const graph = {
    base: [],
    head: [
      { from: "b.ts", to: "a.ts" },
      { from: "a.ts", to: "b.ts" },
    ],
  };
  expect(buildMap(model({ files, graph }))).toEqual(
    buildMap(
      model({ files: files.toReversed(), graph: { base: [], head: graph.head.toReversed() } }),
    ),
  );
});

test("a renamed file that drops an export is marked as breaking", () => {
  const map = buildMap(
    model({
      files: [file("b.ts", "renamed", "a.ts")],
      contracts: [
        {
          id: "a.ts#contract:variable:price",
          path: "a.ts",
          kind: "variable",
          name: "price",
          status: "removed",
          breaking: true,
          breakingReasons: ["removed"],
        },
      ],
    }),
  );
  expect(map.nodes.map((node) => node.breaking)).toEqual([true]);
});

test("a file that is only there for a consumer list is not on the map", () => {
  const map = buildMap(
    model({
      files: [file("a.ts", "changed")],
      neighbours: [{ path: "far.ts", kind: "supported", offMap: true }],
      graph: { base: [], head: [{ from: "far.ts", to: "a.ts" }] },
    }),
  );
  expect(JSON.stringify(map)).not.toContain("far.ts");
});
