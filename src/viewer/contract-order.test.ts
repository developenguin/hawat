import { expect, test } from "vitest";
import type { ContractChange } from "../core/model/change-model.ts";
import { foldsSafeItems, orderContracts } from "./contract-order.ts";

type Options = { kind?: ContractChange["kind"]; left?: boolean; breaking?: boolean };

const contract = (
  path: string,
  name: string,
  { kind = "function", left = false, breaking = true }: Options = {},
): ContractChange => ({
  id: `${path}#${kind}:${name}`,
  path,
  kind,
  name,
  status: "changed",
  breaking,
  breakingReasons: [],
  consumers: [{ path: "user.ts", changed: !left, side: "head", lines: [] }],
});

const ids = (contracts: ContractChange[]) => contracts.map(({ id }) => id);

test("files with a consumer left behind come first, each file kept together", () => {
  const { breaking, other } = orderContracts([
    contract("z.ts", "b", { left: true }),
    contract("a.ts", "done"),
    contract("z.ts", "a"),
    contract("z.ts", "c", { kind: "class" }),
    contract("m.ts", "safe", { breaking: false }),
  ]);
  expect(ids(breaking)).toEqual([
    "z.ts#class:c",
    "z.ts#function:a",
    "z.ts#function:b",
    "a.ts#function:done",
  ]);
  expect(ids(other)).toEqual(["m.ts#function:safe"]);
});

test.each([
  [10, 10, false],
  [10, 11, true],
])("%i safe contracts and %i files fold: %s", (safe, files, folds) => {
  const contracts = Array.from({ length: safe }, (_, index) =>
    contract("a.ts", `f${index}`, { breaking: false }),
  );
  contracts.push(contract("a.ts", "broken"));
  expect(foldsSafeItems(contracts, files)).toBe(folds);
});
