import { expect, test } from "vitest";
import { parseJsonc } from "./jsonc.ts";

test("comments, trailing commas and a byte order mark are accepted", () => {
  const text = '\uFEFF{\n // line\n "a": [1, 2,], /* block */ "b": {"c": 3,},\n}';
  expect(parseJsonc(text)).toEqual({ a: [1, 2], b: { c: 3 } });
});

test("comment and comma lookalikes inside strings stay", () => {
  expect(parseJsonc('{"url": "http://x/*y*/", "s": "a,]", "q": "\\" // not a comment"}')).toEqual({
    url: "http://x/*y*/",
    s: "a,]",
    q: '" // not a comment',
  });
});

test("text that isn't JSON gives undefined", () => {
  expect(parseJsonc("{ nope")).toBeUndefined();
});
