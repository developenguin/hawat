import { expect, test } from "vitest";
import type { FileChange } from "../model/change-model.ts";
import { loadParsers } from "../parsing/parsers.ts";
import { contractChanges } from "./compare-contracts.ts";

const parsers = await loadParsers();

function fileOf(base: string | undefined, head: string | undefined, extra = {}): FileChange {
  return {
    path: "src/a.ts",
    status: "changed",
    kind: "supported",
    language: "typescript",
    notes: [],
    lines: { added: 0, removed: 0 },
    hunks: [],
    entities: [],
    ...(base !== undefined && { base: { text: base, highlights: [] } }),
    ...(head !== undefined && { head: { text: head, highlights: [] } }),
    ...extra,
  };
}

const compare = (base: string, head: string) => contractChanges([fileOf(base, head)], parsers);
const summary = (base: string, head: string) =>
  compare(base, head).map(({ kind, name, status, breakingReasons }) => [
    kind,
    name,
    status,
    ...breakingReasons,
  ]);

test("an unannotated return type is not compared", () => {
  expect(
    compare(
      "export function total(a: number) { return 1; }",
      "export function total(a: number) { return 'x'; }",
    ),
  ).toEqual([]);
});

test("function forms and breaking reasons", () => {
  expect(
    summary(
      "export function f(a: number, b?: string, c = 1): void {}",
      "export function f(a: string, b: string): number {}",
    ),
  ).toEqual([
    [
      "function",
      "f",
      "changed",
      "parameter a type changed",
      "parameter b now required",
      "parameter c removed",
      "return type changed",
    ],
  ]);
  expect(
    compare(
      "export function f(a: number) {}",
      "export function f(a: number, {x, y}: P, ...r: string[]) {}",
    )[0],
  ).toMatchObject({
    before: "f(a: number): unspecified",
    after: "f(a: number, {x, y}: P, ...r: string[]): unspecified",
    breaking: true,
    breakingReasons: ["required parameter {…} added"],
  });
});

test("an optional parameter added is not breaking", () => {
  expect(
    compare(
      "export function f(a: number) {}",
      "export function f(a: number, b?: string, c = 2) {}",
    )[0],
  ).toMatchObject({
    breaking: false,
    after: "f(a: number, b?: string, c?: unspecified = …): unspecified",
  });
});

test("overloads list their signatures; removing one is breaking", () => {
  const base =
    "export function f(a: number): void;\nexport function f(a: string): void;\nexport function f(a: any) {}";
  const head = "export function f(a: number): void;\nexport function f(a: any) {}";
  expect(compare(base, head)[0]).toMatchObject({
    before: "f(a: number): void\nf(a: string): void",
    after: "f(a: number): void",
    breakingReasons: ["overload removed"],
  });
});

test("variables, objects, namespaces and arrow functions", () => {
  expect(
    summary(
      "export const a: number = 1;\nexport const o = { x: 1, y: 2 };\nexport namespace N { export const p = 1; export function q() {} }\nexport const g = (a: number) => a;",
      "export const a: string = 'x';\nexport const o = { x: 1 };\nexport namespace N { export const p = 1; }\nexport const g = (a: number, b: number) => a;",
    ),
  ).toEqual([
    ["function", "g", "changed", "required parameter b added"],
    ["namespace", "N", "changed", "member q removed"],
    ["object", "o", "changed", "key y removed"],
    ["variable", "a", "changed", "type changed"],
  ]);
});

test("not exported means not a contract; added and removed", () => {
  expect(
    summary("function hidden() {}\nexport const gone = 1;", "export function added() {}"),
  ).toEqual([
    ["variable", "gone", "removed", "removed"],
    ["function", "added", "added"],
  ]);
});

test("re-exports, default exports and export lists", () => {
  const base =
    'export * from "./x";\nexport { a, b as c } from "./y";\nimport { z } from "./z";\nexport { z };\nfunction local(a: number) {}\nexport { local as renamed };\nexport default function Main(a: number) {}';
  const head =
    'export * from "./x";\nexport * from "./w";\nexport { a } from "./y";\nexport { z } from "./z2";\nfunction local(a: number) {}\nexport { local as renamed };\nexport default function Main(a: string) {}';
  expect(summary(base, head)).toEqual([
    ["function", "default", "changed", "parameter a type changed"],
    ["re-export", "c", "removed", "removed"],
    ["re-export", "*", "changed"],
    ["re-export", "z", "changed"],
  ]);
});

test("a moved export is removed and added; a renamed file moves all contracts", () => {
  const changes = contractChanges(
    [
      fileOf("export const a = 1;", "export const a = 1;", {
        status: "renamed",
        previousPath: "src/old.ts",
      }),
    ],
    parsers,
  );
  expect(changes.map(({ id, status }) => [id, status])).toEqual([
    ["src/old.ts#contract:variable:a", "removed"],
    ["src/a.ts#contract:variable:a", "added"],
  ]);
});

test("components are left to their own rules; entity ids link to entities", () => {
  const changes = contractChanges(
    [
      fileOf(
        "export function Card() { return <i />; }\nexport function f() {}",
        "export function Card(p: P) { return <i />; }\nexport function f(a: number) {}",
        { path: "src/a.tsx", language: "tsx", entities: [] },
      ),
    ],
    parsers,
  );
  expect(changes.map(({ name, entityId }) => [name, entityId])).toEqual([
    ["f", "src/a.tsx#function:f"],
  ]);
});

test("breaking changes come first", () => {
  const changes = contractChanges(
    [
      fileOf("export const a = 1;", "export const a = 2; export const b = 1;"),
      fileOf("export const z = 1;", "", { path: "src/z.ts", status: "removed" }),
    ],
    parsers,
  );
  expect(changes.map(({ path, breaking }) => [path, breaking])).toEqual([
    ["src/z.ts", true],
    ["src/a.ts", false],
  ]);
});

test("namespace blocks of one name merge", () => {
  expect(
    compare(
      "export namespace N { export const a = 1; }\nexport namespace N { export const b = 1; }",
      "export namespace N { export const a = 1; }",
    ).map(({ before, after, breakingReasons }) => [before, after, breakingReasons]),
  ).toEqual([["a\nb", "a", ["member b removed"]]]);
});

test("rest, array and destructured parameters, anonymous defaults and namespaces re-exported", () => {
  expect(
    compare(
      "export default { a: 1 };\nexport const { p, q } = obj;\nexport * as ns from './n';",
      "export default { a: 1, b: 2 };\nexport const { p } = obj;\nexport * as ns from './n';",
    ).map(({ kind, name, status }) => [kind, name, status]),
  ).toEqual([
    ["variable", "q", "removed"],
    ["object", "default", "changed"],
  ]);
});

test("a default export of an imported or later-declared name is a contract", () => {
  expect(
    summary(
      'import X from "./x";\nexport default X;',
      "export default Y;\nfunction Y(a: number) {}",
    ),
  ).toEqual([
    ["variable", "default", "removed", "removed"],
    ["function", "default", "added"],
  ]);
  expect(summary('import X from "./x";\nexport default X;', "export const k = 1;")).toEqual([
    ["variable", "default", "removed", "removed"],
    ["variable", "k", "added"],
  ]);
});

test("a component exported through a clause is not a function contract", () => {
  expect(
    contractChanges(
      [
        fileOf(
          "function Card() { return <i />; }\nexport { Card };",
          "function Card(p: P) { return <i />; }\nexport { Card };",
          { path: "src/a.tsx", language: "tsx" },
        ),
      ],
      parsers,
    ),
  ).toEqual([]);
});

test("a this parameter is not positional", () => {
  expect(
    compare("export function f(this: A, a: number) {}", "export function f(a: number) {}"),
  ).toEqual([]);
});

const file = (base: string, head: string) =>
  contractChanges([fileOf(base, head, { language: "javascript", path: "src/a.js" })], parsers).map(
    ({ kind, name, status, breakingReasons }) => [kind, name, status, ...breakingReasons],
  );

test("CommonJS exports are contracts", () => {
  expect(
    file(
      "const f = (a) => a;\nmodule.exports = { f, k: 1, o: { x: 1 } };\nexports.z = 1;\nmodule.exports.w = () => {};",
      "const f = (a, b) => a;\nmodule.exports = { f, o: { x: 1 } };\nexports.z = 1;",
    ),
  ).toEqual([
    ["function", "f", "changed", "required parameter b added"],
    ["function", "w", "removed", "removed"],
    ["variable", "k", "removed", "removed"],
  ]);
  expect(file("module.exports = 1;", "module.exports = function () {};")).toEqual([
    ["variable", "default", "removed", "removed"],
    ["function", "default", "added"],
  ]);
});
