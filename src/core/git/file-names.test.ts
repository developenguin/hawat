import { describe, expect, test } from "vitest";
import { nameFromBytes, nameFromText, nameToBytes, splitNul } from "./file-names.ts";

const latin1 = (text: string) => Buffer.from(text, "latin1");
const utf8 = (text: string) => Buffer.from(text);

// Name on disk, name shown.
const names: [Buffer, string][] = [
  [latin1("café.txt"), "caf\\xE9.txt"],
  [utf8("café.txt"), "café.txt"],
  [utf8("a\\b.txt"), "a\\b.txt"],
  [utf8("\\xE9.txt"), "\\\\xE9.txt"],
  [utf8("\\xe9.txt"), "\\\\xe9.txt"],
  [latin1("é.txt"), "\\xE9.txt"],
  [latin1("è.txt"), "\\xE8.txt"],
  [latin1("a\\é"), "a\\\\\\xE9"],
  [Buffer.concat([utf8("€"), Buffer.from([0xe2, 0x82]), utf8(".txt")]), "€\\xE2\\x82.txt"],
  [Buffer.from([0xed, 0xa0, 0x80]), "\\xED\\xA0\\x80"],
  [Buffer.concat([utf8("a\\b/"), latin1("é.ts")]), "a\\b/\\xE9.ts"],
  [utf8("nested/"), "nested/"],
];

describe("file names", () => {
  test.each(names)("codes %s as %s and back", (bytes, shown) => {
    expect(nameFromBytes(bytes)).toBe(shown);
    expect(nameToBytes(shown)).toEqual(bytes);
  });

  test("no two names are shown alike", () => {
    expect(new Set(names.map(([bytes]) => nameFromBytes(bytes))).size).toBe(names.length);
  });

  test("text from a file means real names", () => {
    expect(nameFromText(".", "\\xE9.js")).toBe("\\\\xE9.js");
    expect(nameFromText("\\xE9", "./b.ts")).toBe("\\xE9/b.ts");
    expect(nameFromText("\\xE9", "../\\xE9/b.ts")).toBe("\\\\xE9/b.ts");
    expect(nameFromText("a/b", "..")).toBe("a");
  });

  test("splits NUL-separated output", () => {
    expect(splitNul(utf8("a\0b\0"))).toEqual([utf8("a"), utf8("b")]);
  });
});
