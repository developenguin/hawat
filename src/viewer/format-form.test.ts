import { expect, test } from "vitest";
import { formatForm } from "./format-form.ts";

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
