import { expect, test } from "vitest";
import type { ExtractedEntity } from "../parsing/extract-entities.ts";
import { entityChanges } from "./entity-changes.ts";

const entity = (
  kind: ExtractedEntity["kind"],
  name: string,
  text: string,
  line = 1,
): ExtractedEntity => ({
  kind,
  name,
  text,
  startLine: line,
  endLine: line + 1,
});

test("new, changed and removed entities carry their ranges; unchanged ones are left out", () => {
  const base = [
    entity("function", "same", "a"),
    entity("function", "edit", "b", 3),
    entity("class", "gone", "c", 6),
  ];
  const head = [
    entity("function", "same", "a"),
    entity("function", "edit", "B", 4),
    entity("function", "added", "d", 9),
  ];
  expect(entityChanges("src/a.ts", base, head)).toEqual([
    {
      id: "src/a.ts#class:gone",
      kind: "class",
      name: "gone",
      status: "removed",
      base: { startLine: 6, endLine: 7 },
    },
    {
      id: "src/a.ts#function:added",
      kind: "function",
      name: "added",
      status: "new",
      head: { startLine: 9, endLine: 10 },
    },
    {
      id: "src/a.ts#function:edit",
      kind: "function",
      name: "edit",
      status: "changed",
      base: { startLine: 3, endLine: 4 },
      head: { startLine: 4, endLine: 5 },
    },
  ]);
});

test("a new or removed file has every entity new or removed", () => {
  expect(
    entityChanges("a.ts", undefined, [entity("type", "T", "x")]).map((change) => change.status),
  ).toEqual(["new"]);
  expect(
    entityChanges("a.ts", [entity("type", "T", "x")], undefined).map((change) => change.status),
  ).toEqual(["removed"]);
});

test("the same name in different kinds is two entities, sorted by kind then name", () => {
  const head = [
    entity("variable", "b", "1"),
    entity("function", "z", "2"),
    entity("function", "a", "3"),
    entity("variable", "a", "4"),
  ];
  expect(entityChanges("a.ts", [], head).map((change) => change.id)).toEqual([
    "a.ts#function:a",
    "a.ts#function:z",
    "a.ts#variable:a",
    "a.ts#variable:b",
  ]);
});

test("a comment edit inside an entity counts as a change", () => {
  const changes = entityChanges(
    "a.ts",
    [entity("function", "f", "function f() {}")],
    [entity("function", "f", "function f() { /* x */ }")],
  );
  expect(changes.map((change) => change.status)).toEqual(["changed"]);
});
