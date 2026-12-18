import { expect, test } from "vitest";
import { isLockfile, languageOf } from "./classify.ts";

test.each([
  ["pnpm-lock.yaml", true],
  ["packages/app/yarn.lock", true],
  ["bun.lockb", true],
  ["my-pnpm-lock.yaml", false],
  ["lock.json", false],
])("isLockfile(%s) is %s", (path, expected) => {
  expect(isLockfile(path)).toBe(expected);
});

test.each([
  ["a.ts", "typescript"],
  ["dir.ts/a.tsx", "tsx"],
  ["a.test.mjs", "javascript"],
  ["a.cjs", "javascript"],
  ["page.html", "html"],
  ["style.css", "css"],
  ["a.mts", undefined],
  ["a.d.cts", undefined],
  ["Makefile", undefined],
  [".ts", undefined],
  ["dir.ts/readme", undefined],
])("languageOf(%s) is %s", (path, expected) => {
  expect(languageOf(path)).toBe(expected);
});
