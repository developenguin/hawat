import { expect, test } from "vitest";
import { compareUtf8 } from "./sorting.ts";

test("sorts by UTF-8 bytes, where UTF-16 order would put the emoji first", () => {
  const privateUseCharacter = "\uE000";
  const emoji = "\u{1F600}";
  expect([emoji, privateUseCharacter].toSorted(compareUtf8)).toEqual([privateUseCharacter, emoji]);
  expect([emoji, privateUseCharacter].toSorted()).toEqual([emoji, privateUseCharacter]);
});
