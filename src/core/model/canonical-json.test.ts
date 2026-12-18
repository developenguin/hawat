import { expect, test } from "vitest";
import { canonicalJson, shortHash } from "./canonical-json.ts";

test("sorts keys by UTF-8 bytes at every depth and keeps array order", () => {
  expect(canonicalJson({ b: [3, { y: 1, x: 2 }], a: null, "\u{1F600}": 1, "\uFF5E": 2 })).toBe(
    '{"a":null,"b":[3,{"x":2,"y":1}],"\uFF5E":2,"\u{1F600}":1}',
  );
});

test("leaves out undefined properties and escapes newlines", () => {
  expect(canonicalJson({ a: undefined, b: "x\ny" })).toBe('{"b":"x\\ny"}');
});

test("shortHash is 12 lowercase hex characters", () => {
  expect(shortHash("hawat")).toMatch(/^[0-9a-f]{12}$/);
});
