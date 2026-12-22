import { expect, test } from "vitest";
import type { ContractChange, FileChange } from "../core/model/change-model.ts";
import { resolveSelection } from "./selection.ts";

const file = (path: string, previousPath?: string): FileChange => ({
  path,
  ...(previousPath === undefined ? {} : { previousPath }),
  status: previousPath === undefined ? "changed" : "renamed",
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [],
});
const contract = (path: string): ContractChange => ({
  id: `${path}#contract:variable:z`,
  path,
  kind: "variable",
  name: "z",
  status: "removed",
  breaking: true,
  breakingReasons: [],
});
const model = {
  files: [file("src/new.ts", "src/old.ts"), file("src/a.ts")],
  contracts: [contract("src/old.ts"), contract("src/a.ts")],
};

test("a contract finds its file, a removed contract of a renamed file finds the new name", () => {
  expect(
    resolveSelection(model, { kind: "contract", id: "src/a.ts#contract:variable:z" })?.file.path,
  ).toBe("src/a.ts");
  expect(
    resolveSelection(model, { kind: "contract", id: "src/old.ts#contract:variable:z" })?.file.path,
  ).toBe("src/new.ts");
});

test("something the model doesn't hold selects nothing", () => {
  expect(resolveSelection(model, { kind: "file", path: "nope.ts" })).toBeUndefined();
  expect(resolveSelection(model, { kind: "contract", id: "nope" })).toBeUndefined();
  expect(resolveSelection(model, undefined)).toBeUndefined();
});
