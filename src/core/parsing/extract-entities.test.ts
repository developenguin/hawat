import { expect, test } from "vitest";
import { loadParsers } from "./parsers.ts";

const parsers = await loadParsers();

const entitiesOf = (source: string, language: "typescript" | "tsx" | "javascript" = "tsx") =>
  (parsers.analyse(language, source)?.entities ?? []).map(
    (entity) => `${entity.kind}:${entity.name}`,
  );

test.each([
  [
    "function, class, type, interface and enum declarations",
    "function f() {}\nclass C {}\ntype T = 1;\ninterface I {}\nenum E {}\n",
    ["function:f", "class:C", "type:T", "interface:I", "enum:E"],
  ],
  [
    "exported declarations",
    "export function f() {}\nexport class C {}\nexport const x = 1;\n",
    ["function:f", "class:C", "variable:x"],
  ],
  [
    "exported ambient declarations",
    "export declare function g(): void;\nexport declare const x: number;\ndeclare const y: number;\n",
    ["function:g", "variable:x", "variable:y"],
  ],
  [
    "an overloaded component is one component",
    "export function Foo(a: string): JSX.Element;\nexport function Foo(a: any) { return <i />; }\n",
    ["component:Foo"],
  ],
  [
    "parenthesised and asserted initializers still follow their value",
    "const a = (() => 1);\nconst b = (() => 2) as Fn;\nconst c = (class {}) satisfies K;\n",
    ["function:a", "function:b", "class:c"],
  ],
  [
    "abstract classes and ambient functions",
    "abstract class A {}\ndeclare function g(): void;\n",
    ["class:A", "function:g"],
  ],
  [
    "a declarator's kind follows its initializer",
    "const a = () => 1;\nconst b = function () {};\nconst c = class {};\nconst d = 1;\nlet e;\n",
    ["function:a", "function:b", "class:c", "variable:d", "variable:e"],
  ],
  [
    "destructuring gives one variable per bound name",
    "const { a, b: [c, d = 1], ...e } = o;\n",
    ["variable:a", "variable:c", "variable:d", "variable:e"],
  ],
  ["several declarators", "const a = 1, b = () => 2;\n", ["variable:a", "function:b"]],
  [
    "components, exported or not, wrappers included",
    "function CartRow() { return <li />; }\nconst Row = () => <b />;\nexport const Memo = memo(() => <i />);\nconst Ref = React.forwardRef((p, r) => <u />);\nconst Nested = memo(forwardRef(() => <p />));\n",
    ["component:CartRow", "component:Row", "component:Memo", "component:Ref", "component:Nested"],
  ],
  [
    "PascalCase without JSX, or JSX without PascalCase, is no component",
    "function Plain() { return 1; }\nconst row = () => <b />;\nconst MAX = () => <b />;\n",
    ["function:Plain", "function:row", "function:MAX"],
  ],
  [
    "a wrapper around something else is a variable",
    "const Wrapped = memo(Inner);\n",
    ["variable:Wrapped"],
  ],
  [
    "named default exports keep their name and kind",
    "export default function CartRow() { return <i />; }\n",
    ["component:CartRow"],
  ],
  [
    "a default export of a name adds no entity",
    "const Foo = 1;\nexport default Foo;\n",
    ["variable:Foo"],
  ],
  [
    "anonymous default exports are one default-export",
    "export default () => 1;\n",
    ["default-export:default"],
  ],
  ["an anonymous default class", "export default class {}\n", ["default-export:default"]],
  [
    "overloads and merged declarations are one entity",
    "function f(a: string): void;\nfunction f(a: number): void;\nfunction f(a: any) {}\ninterface I { a: 1 }\ninterface I { b: 2 }\n",
    ["function:f", "interface:I"],
  ],
  [
    "only top-level declarations",
    "if (x) { function inner() {} }\nfunction outer() { const local = 1; }\n",
    ["function:outer"],
  ],
])("%s", (_name, source, expected) => {
  expect(entitiesOf(source)).toEqual(expected);
});

test("a merged entity spans from the first start line to the last end line", () => {
  const [entity] =
    parsers.analyse(
      "typescript",
      "function f(a: string): void;\nconst x = 1;\nfunction f(a: any) {\n}\n",
    )?.entities ?? [];
  expect([entity?.kind, entity?.startLine, entity?.endLine]).toEqual(["function", 1, 4]);
});
