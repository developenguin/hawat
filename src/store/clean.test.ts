import { expect, test } from "vitest";
import { describeRemoved } from "./clean.ts";

test.each([
  [[], "Nothing to clean."],
  [[[0, "fetched ref", "fetched refs"]], "Nothing to clean."],
  [[[1, "fetched ref", "fetched refs"]], "Removed 1 fetched ref."],
  [
    [
      [3, "review file", "review files"],
      [4, "fetched ref", "fetched refs"],
    ],
    "Removed 3 review files and 4 fetched refs.",
  ],
  [
    [
      [2, "review file", "review files"],
      [1, "exclude entry", "exclude entries"],
      [1, "fetched ref", "fetched refs"],
    ],
    "Removed 2 review files, 1 exclude entry and 1 fetched ref.",
  ],
] as const)("%j", (counts, expected) => {
  expect(describeRemoved(counts)).toBe(expected);
});

test("the exclude entry is named last, whatever its count", () => {
  expect(
    describeRemoved(
      [
        [3, "review file", "review files"],
        [4, "fetched ref", "fetched refs"],
      ],
      true,
    ),
  ).toBe("Removed 3 review files, 4 fetched refs and the .hawat exclude entry.");
  expect(describeRemoved([], true)).toBe("Removed the .hawat exclude entry.");
});
