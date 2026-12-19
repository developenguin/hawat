import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const card = (props: string, extra = "") =>
  `${extra}export function CartRow(${props}) { return <li />; }`;

test("Required prop added: breaking, with its props before and after", () => {
  const [change] = compare(
    card("p: { name: string }"),
    card("p: { name: string; currency: string }"),
  );
  expect(change).toMatchObject({
    kind: "component",
    name: "CartRow",
    status: "changed",
    breaking: true,
    breakingReasons: ["required prop currency added"],
    before: "name: string",
    after: "currency: string\nname: string",
    entityId: "src/a.tsx#component:CartRow",
  });
});

test("Optional prop added: changed, not breaking", () => {
  const [change] = compare(
    card("p: { name: string }"),
    card("p: { name: string; compact?: boolean }"),
  );
  expect(change).toMatchObject({ status: "changed", breaking: false, breakingReasons: [] });
  expect(change?.after).toBe("compact?: boolean\nname: string");
});

test("prop removed, made required, and type changed", () => {
  expect(
    compare(card("p: { a: string; b?: number; c: 1 }"), card("p: { b: number; c: 2 }"))[0]
      ?.breakingReasons,
  ).toEqual(["prop a removed", "prop b now required", "prop c type changed"]);
});

test("props come from a type declared in the file, or from destructured names", () => {
  const declared = compare(
    "",
    "interface P { a: string; b?: number }\nexport const Row = ({ a, b }: P) => <i />;",
  )[0];
  expect(declared?.after).toBe("a: string\nb?: number");
  const destructured = compare("", "export const Row = ({ z, y = 1 }) => <i />;")[0];
  expect(destructured?.after).toBe("y?: unspecified\nz: unspecified");
});

test("anything else is one pseudo-prop", () => {
  expect(compare("", "export const Row = (props: A & B) => <i />;")[0]?.after).toBe(
    "(props): A & B",
  );
  expect(compare("", "export const Row = (props) => <i />;")[0]?.after).toBe(
    "(props): unspecified",
  );
});

test("memo and forwardRef wrappers, and default exports, are components", () => {
  const changes = compare(
    "",
    "export const Alpha = memo((p: { x: 1 }) => <i />);\nexport const Beta = forwardRef((p: { y: 1 }, ref) => <i />);\nexport default function Gamma(p: { z: 1 }) { return <i />; }",
  );
  expect(changes.map(({ kind, name, after }) => [kind, name, after])).toEqual([
    ["component", "Alpha", "x: 1"],
    ["component", "Beta", "y: 1"],
    ["component", "default", "z: 1"],
  ]);
});

test("a component is not also a function contract", () => {
  expect(compare("", card("")).map(({ kind }) => kind)).toEqual(["component"]);
});

test("a props type declared after the component is found; rest elements are not props", () => {
  expect(
    compare(
      "export function Row({ a }: P) { return <i />; }\ninterface P { a: string }",
      "export function Row({ a }: P) { return <i />; }\ninterface P { a: string; b: string }",
    )[0]?.breakingReasons,
  ).toEqual(["required prop b added"]);
  expect(
    compare(
      "export const Row = ({ a }) => <i />;",
      "export const Row = ({ a, ...rest }) => <i />;",
    ),
  ).toEqual([]);
});

test("props from forwardRef and memo type arguments; clause exports", () => {
  expect(
    compare("", "export const Fwd = forwardRef<HTMLDivElement, { x: 1 }>((p, ref) => <i />);")[0]
      ?.after,
  ).toBe("x: 1");
  expect(
    compare(
      "function Row() { return <i />; }\nexport { Row };",
      "function Row(p: { a: 1 }) { return <i />; }\nexport { Row };",
    )[0],
  ).toMatchObject({ kind: "component", name: "Row", breaking: true });
});
