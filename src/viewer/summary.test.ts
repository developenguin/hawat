import { expect, test } from "vitest";
import type { Consumer, ContractChange } from "../core/model/change-model.ts";
import { summarize } from "./summary.ts";

const consumer = (path: string, changed = false): Consumer => ({
  path,
  changed,
  side: "head",
  lines: [],
});

const contract = (name: string, path: string, consumers?: Consumer[]): ContractChange => ({
  id: `${path}#contract:function:${name}`,
  path,
  kind: "function",
  name,
  status: "changed",
  breaking: true,
  breakingReasons: [],
  ...(consumers && { consumers }),
});

const summary = (...contracts: ContractChange[]) =>
  summarize({ contracts })
    .map((part) => (typeof part === "string" ? part : part.text))
    .join("");

test("no breaking change", () => {
  expect(summary({ ...contract("a", "a.ts"), breaking: false })).toBe("No breaking changes");
});

test("one breaking change whose consumers were all changed", () => {
  expect(summary(contract("a", "a.ts", [consumer("b.ts", true)]))).toBe(
    "⚠ 1 breaking change · 0 with consumers not changed",
  );
});

test("counts only consumers that were not changed, and names the contract", () => {
  const consumers = [consumer("b.ts"), consumer("c.ts"), consumer("d.ts", true)];
  expect(summary(contract("a", "a.ts", consumers))).toBe(
    "⚠ 1 breaking change · 1 with consumers not changed: a (2)",
  );
});

test("untracked changes are counted apart", () => {
  expect(summary(contract(".a", "a.css"))).toBe("⚠ 1 breaking change · 1 not tracked");
});

test("default and repeated names get their file, or path", () => {
  const used = [consumer("u.ts")];
  expect(
    summary(
      contract("default", "x/cart.ts", used),
      contract("f", "x/a.ts", used),
      contract("f", "y/b.ts", used),
      contract("g", "x/index.ts", used),
      contract("g", "y/index.ts", used),
    ),
  ).toBe(
    "⚠ 5 breaking changes · 5 with consumers not changed: f in a.ts (1), default in cart.ts (1), g in x/index.ts (1), f in b.ts (1), g in y/index.ts (1)",
  );
});

test("two kinds of one name in one file are told apart", () => {
  const used = [consumer("u.ts")];
  const type = { ...contract("Foo", "a.ts", used), kind: "type" as const };
  expect(summary(contract("Foo", "a.ts", used), type)).toBe(
    "⚠ 2 breaking changes · 2 with consumers not changed: function Foo in a.ts (1), type Foo in a.ts (1)",
  );
});

test("at most five names", () => {
  const many = ["a", "b", "c", "d", "e", "f", "g"].map((name) =>
    contract(name, "a.ts", [consumer("u.ts")]),
  );
  expect(summary(...many)).toBe(
    "⚠ 7 breaking changes · 7 with consumers not changed: a (1), b (1), c (1), d (1), e (1), and 2 more",
  );
});

test("names point at their contract, those of files with something left behind first", () => {
  const left = contract("z", "z.ts", [consumer("u.ts")]);
  const done = contract("a", "a.ts", [consumer("u.ts", true)]);
  const parts = summarize({ contracts: [done, left] });
  expect(parts.filter((part) => typeof part !== "string")).toEqual([{ id: left.id, text: "z" }]);
});
