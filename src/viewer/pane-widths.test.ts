import { expect, test } from "vitest";
import { clampLeft } from "./pane-widths.ts";

test("the border can't go past what the columns need", () => {
  expect(clampLeft(1400, 500)).toBe(500);
  expect(clampLeft(1400, 100)).toBe(320);
  expect(clampLeft(1400, 1300)).toBe(1400 - 360);
  expect(clampLeft(500, 400)).toBe(320);
});
