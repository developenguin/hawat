import { expect, test } from "vitest";
import type {
  ContractChange,
  EntityChange,
  FileChange,
  NeighbourFile,
} from "../core/model/change-model.ts";
import { mapTarget, resolveSelection } from "./selection.ts";

const entity = (path: string): EntityChange => ({
  id: `${path}#function:run`,
  kind: "function",
  name: "run",
  status: "changed",
});
const file = (path: string, previousPath?: string): FileChange => ({
  path,
  ...(previousPath === undefined ? {} : { previousPath }),
  status: previousPath === undefined ? "changed" : "renamed",
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [entity(path)],
  consumers: [],
});
const contract = (path: string): ContractChange => ({
  id: `${path}#contract:variable:z`,
  path,
  kind: "variable",
  name: "z",
  status: "removed",
  breaking: true,
  breakingReasons: [],
  entityId: `${path}#function:run`,
});
const neighbour: NeighbourFile = { path: "src/unchanged.ts", kind: "supported" };
const model = {
  files: [file("src/new.ts", "src/old.ts"), file("src/a.ts")],
  contracts: [contract("src/old.ts"), contract("src/a.ts")],
  neighbours: [neighbour],
};

test("a file, a contract, an entity and a neighbour each resolve from their id", () => {
  expect(resolveSelection(model, "src/a.ts")).toMatchObject({ kind: "file" });
  expect(resolveSelection(model, "src/a.ts#contract:variable:z")).toMatchObject({
    file: { path: "src/a.ts" },
    contract: { name: "z" },
    entity: { name: "run" },
  });
  expect(resolveSelection(model, "src/a.ts#function:run")).toMatchObject({
    file: { path: "src/a.ts" },
    entity: { name: "run" },
  });
  expect(resolveSelection(model, "src/unchanged.ts")).toMatchObject({ kind: "neighbour" });
});

test("a removed contract of a renamed file finds the new name", () => {
  const selected = resolveSelection(model, "src/old.ts#contract:variable:z");
  expect(selected?.kind === "file" && selected.file.path).toBe("src/new.ts");
});

test("something the model doesn't hold selects nothing", () => {
  expect(resolveSelection(model, "nope.ts")).toBeUndefined();
  expect(resolveSelection(model, undefined)).toBeUndefined();
});

test("the map draws a selection on its file, and on the entity row when there is one", () => {
  const selected = resolveSelection(model, "src/a.ts#contract:variable:z");
  expect(selected && mapTarget(selected)).toEqual({
    node: "src/a.ts",
    entity: "src/a.ts#function:run",
  });
  const plain = resolveSelection(model, "src/a.ts");
  expect(plain && mapTarget(plain)).toEqual({ node: "src/a.ts" });
  const near = resolveSelection(model, "src/unchanged.ts");
  expect(near && mapTarget(near)).toEqual({ node: "src/unchanged.ts" });
});
