import { expect, test } from "vitest";
import { describeRemoved } from "./clean.ts";

test.each([
  [[], "Nothing to clean."],
  [[[0, "downloaded PR copy", "downloaded PR copies"]], "Nothing to clean."],
  [[[1, "downloaded PR copy", "downloaded PR copies"]], "Removed 1 downloaded PR copy."],
  [
    [
      [3, "review file", "review files"],
      [4, "downloaded PR copy", "downloaded PR copies"],
    ],
    "Removed 3 review files and 4 downloaded PR copies.",
  ],
  [
    [
      [2, "review file", "review files"],
      [1, "exclude entry", "exclude entries"],
      [1, "downloaded PR copy", "downloaded PR copies"],
    ],
    "Removed 2 review files, 1 exclude entry and 1 downloaded PR copy.",
  ],
] as const)("%j", (counts, expected) => {
  expect(describeRemoved(counts)).toBe(expected);
});

test("the exclude entry is named last, whatever its count", () => {
  expect(
    describeRemoved(
      [
        [3, "review file", "review files"],
        [4, "downloaded PR copy", "downloaded PR copies"],
      ],
      true,
    ),
  ).toBe(
    "Removed 3 review files, 4 downloaded PR copies and the .hawat entry in git's local ignore list.",
  );
  expect(describeRemoved([], true)).toBe("Removed the .hawat entry in git's local ignore list.");
});
