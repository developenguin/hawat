import { expect, test } from "vitest";
import { contractChanges } from "./compare-contracts.ts";
import { compare, fileOf, parsers } from "./fixtures.ts";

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

test("declarations link to their entities", () => {
  expect(
    compare("export class A {}", "export class A { x = 1; }").map(({ entityId }) => entityId),
  ).toEqual(["src/a.tsx#class:A"]);
});

test("a class's index signature is named without its type; overloads replace the implementation", () => {
  expect(
    reasons("export class A { [k: string]: number; }", "export class A { [k: string]: string; }"),
  ).toEqual([["class", "A"]]);
  expect(
    reasons(
      "export class A { f(a: number): void; f(a: string): void; f(a: any) {} }",
      "export class A { f(a: number): void; f(a: any) {} }",
    ),
  ).toEqual([["class", "A", "member f: overload removed"]]);
});

test("class expressions, abstract defaults and JavaScript fields are classes", () => {
  expect(compare("", "export const K = class { x = 1; };")[0]).toMatchObject({
    kind: "class",
    name: "K",
    after: "class K\nx: unspecified",
  });
  expect(compare("", "export default abstract class X { abstract m(): void }")[0]).toMatchObject({
    kind: "class",
    name: "default",
  });
  const [change] = contractChanges(
    [
      fileOf(
        "module.exports = class Foo { x = 1; y = 2 };",
        "module.exports = class Foo { x = 1 };",
        { language: "javascript", path: "src/a.js" },
      ),
    ],
    parsers,
  );
  expect(change).toMatchObject({ breaking: true, breakingReasons: ["member y removed"] });
});
