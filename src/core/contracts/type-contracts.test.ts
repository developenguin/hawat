import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const reasons = (base: string, head: string) =>
  compare(base, head).map(({ kind, name, breakingReasons }) => [kind, name, ...breakingReasons]);

test("class forms list public members sorted, with modifiers, and skip private ones", () => {
  const [change] = compare(
    "export class A {}",
    "export abstract class B<T> extends C implements D {}\nexport class A<T> extends C implements D {\n  private p = 1;\n  #q = 2;\n  static s: number;\n  protected readonly r?: string;\n  z() {}\n  get g(): number { return 1; }\n  set g(v: number) {}\n  constructor(a: T) {}\n}",
  );
  expect(change?.after).toBe(
    [
      "class A<T> extends C implements D",
      "constructor(a: T)",
      "get g(): number",
      "set g(v: number)",
      "protected readonly r?: string",
      "static s: number",
      "z(): unspecified",
    ].join("\n"),
  );
});

test("class breaking rules", () => {
  expect(
    reasons(
      "export class A { x: number; y = 1; save(id: string, n: number) {} private p = 1; }",
      "export class A { x: string; save(n: number) {} private p = 2; }",
    ),
  ).toEqual([
    [
      "class",
      "A",
      "member save: parameter n removed",
      "member save: parameter n type changed",
      "member x type changed",
      "member y removed",
    ],
  ]);
});

test("interface and object type rules", () => {
  expect(
    reasons(
      "export interface I<T> extends B { a: number; b?: string; c(): void; d: 1 }\nexport type O = { x: number; y?: number };",
      "export interface I<T> extends B { a: string; b: string; d: 1 }\nexport type O = { x: number; y: number; z: 1 };",
    ),
  ).toEqual([
    ["interface", "I", "member a type changed", "member b now required", "member c removed"],
    ["type", "O", "member y now required"],
  ]);
});

test("a non-object type breaks when its text changes", () => {
  expect(reasons("export type U = 'a' | 'b';", "export type U = 'a';")).toEqual([
    ["type", "U", "type changed"],
  ]);
  expect(compare("export type U = 'a';", "export type U = 'a'; // x")).toEqual([]);
});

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

test("declarations link to their entities", () => {
  expect(
    compare("export class A {}", "export class A { x = 1; }").map(({ entityId }) => entityId),
  ).toEqual(["src/a.tsx#class:A"]);
});
