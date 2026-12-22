import { expect, test } from "vitest";
import { dragLeft, dragRight, fitWidths } from "./pane-widths.ts";

const widths = { left: 300, right: 400 };

test("a border can't go past what the panes need", () => {
  expect(dragLeft(1400, widths, 100).left).toBe(220);
  expect(dragLeft(1400, widths, 900).left).toBe(1400 - 400 - 360);
  expect(dragRight(1400, widths, 50).right).toBe(320);
  expect(dragRight(1400, widths, 1300).right).toBe(1400 - 300 - 360);
  expect(dragLeft(1400, widths, 500)).toEqual({ left: 500, right: 400 });
});

test("a window too small for the widths takes from the right pane first", () => {
  expect(fitWidths(1400, widths)).toEqual(widths);
  expect(fitWidths(1000, widths)).toEqual({ left: 300, right: 340 });
  expect(fitWidths(900, widths)).toEqual({ left: 220, right: 320 });
});
