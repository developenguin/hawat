import { describe, expect, test } from "vitest";
import { decodeText, splitLines } from "./decode.ts";

const bytes = (text: string) => Buffer.from(text, "utf8");

describe("decodeText", () => {
  test.each([
    ["plain text", bytes("a\nb"), "a\nb"],
    [
      "a leading byte order mark",
      Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), bytes("a")]),
      "a",
    ],
    ["CRLF and lone CR", bytes("a\r\nb\rc"), "a\nb\nc"],
  ])("%s", (_name, input, expected) => {
    expect(decodeText(input)).toBe(expected);
  });

  test.each([
    ["a NUL byte", Buffer.from([0x61, 0x00, 0x62])],
    ["invalid UTF-8", Buffer.from([0xff, 0xfe, 0x61])],
  ])("%s is binary", (_name, input) => {
    expect(decodeText(input)).toBeUndefined();
  });

  test("a NUL byte after the first 8,000 bytes doesn't make a valid text file binary", () => {
    expect(decodeText(bytes(`${"a".repeat(8000)}\0`))).toBe(`${"a".repeat(8000)}\0`);
  });
});

test.each([
  ["", []],
  ["a", ["a"]],
  ["a\n", ["a"]],
  ["a\nb", ["a", "b"]],
])("splitLines(%j)", (text, expected) => {
  expect(splitLines(text)).toEqual(expected);
});
