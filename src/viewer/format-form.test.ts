import { expect, test } from "vitest";
import { formatForm, formLines } from "./format-form.ts";

test("a short form stays on one line", () => {
  expect(formatForm("price(n: number): unspecified")).toBe("price(n: number): unspecified");
});

test("each member of an object type has its own line", () => {
  expect(
    formatForm(
      "(props): { model: ChangeModel; onState: (state: MapState, n: number) => void; } & { id: string }",
    ),
  ).toBe(`(props): {
  model: ChangeModel;
  onState: (state: MapState, n: number) => void;
} & {
  id: string
}`);
});

test("each parameter has its own line; commas inside generics and text don't break", () => {
  expect(
    formatForm('load(path: Map<string, number>, mode: "a, {b}", options: {}): Promise<void>'),
  ).toBe(`load(
  path: Map<string, number>,
  mode: "a, {b}",
  options: {}
): Promise<void>`);
});

test("a form with its own lines keeps them", () => {
  const form =
    "class Cart {\n  add(item: Item, count: number): void\n  total: number\n  items: Item[]\n}";
  expect(formatForm(form)).toBe(form);
});

const marked = (lines: { text: string; changed: boolean }[]) =>
  lines.filter((line) => line.changed).map((line) => line.text.trim());

test("a grown parameter list marks only the new parameter, though one side was short", () => {
  const { before, after } = formLines(
    "format(amount: number, locale: Locale): string",
    "format(amount: number, locale: Locale, currency: Currency): string",
  );
  expect(marked(before)).toEqual([]);
  expect(marked(after)).toEqual(["currency: Currency"]);
});

const copy = (first: string, second: string) =>
  `copy(${first}: LongPathName, ${second}: LongPathName, mode: Mode): Promise<void>`;

test("swapped parameters are marked", () => {
  const { before, after } = formLines(copy("source", "target"), copy("target", "source"));
  expect(marked(before)).toHaveLength(1);
  expect(marked(after)).toHaveLength(1);
});
