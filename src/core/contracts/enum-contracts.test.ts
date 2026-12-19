import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const reasons = (base: string, head: string) =>
  compare(base, head).map(({ kind, name, breakingReasons }) => [kind, name, ...breakingReasons]);

test("enum members sorted; removing one is breaking, adding is not", () => {
  expect(reasons("export enum E { B, A = 1, C }", "export enum E { A = 1, D }")).toEqual([
    ["enum", "E", "member B removed", "member C removed"],
  ]);
  expect(compare("export enum E { A }", "export enum E { A, B }")[0]).toMatchObject({
    before: "A",
    after: "A\nB",
    breaking: false,
  });
});
