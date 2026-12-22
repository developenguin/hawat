import { expect, test } from "vitest";
import { highlightLine, lineStarts, syntaxCategory } from "./highlight.ts";

test("capture names map to the seven categories by their first part", () => {
  expect(syntaxCategory("keyword")).toBe("keyword");
  expect(syntaxCategory("keyword.control")).toBe("keyword");
  expect(syntaxCategory("conditional")).toBe("keyword");
  expect(syntaxCategory("string.special")).toBe("string");
  expect(syntaxCategory("function.method")).toBe("function");
  expect(syntaxCategory("constructor")).toBe("type");
  expect(syntaxCategory("constant.builtin")).toBe("number");
  expect(syntaxCategory("operator")).toBe("punctuation");
  expect(syntaxCategory("variable.parameter")).toBeUndefined();
  expect(syntaxCategory("keywords")).toBeUndefined();
});

const captures = ["keyword", "string", "comment", "property"];
const text = 'const a = "x";\n/* one\ntwo */ let b;\n';
// `const` and `"x"` on line 1; a comment from line 2 into line 3; `let` on line 3.
const highlights = [0, 5, 0, 10, 13, 1, 15, 28, 2, 29, 32, 0];
const starts = lineStarts(text);

const render = (line: number, lineText: string) =>
  highlightLine(lineText, starts, line, highlights, captures);

test("line starts are offsets of each line", () => {
  expect(starts).toEqual([0, 15, 22, 36]);
});

test("a line is cut at the highlights, the rest stays plain", () => {
  expect(render(1, 'const a = "x";')).toEqual([
    { text: "const", category: "keyword" },
    { text: " a = " },
    { text: '"x"', category: "string" },
    { text: ";" },
  ]);
});

test("a comment that starts on an earlier line colours the start of the next line", () => {
  expect(render(2, "/* one")).toEqual([{ text: "/* one", category: "comment" }]);
  expect(render(3, "two */ let b;")).toEqual([
    { text: "two */", category: "comment" },
    { text: " " },
    { text: "let", category: "keyword" },
    { text: " b;" },
  ]);
});

test("a capture without a category stays plain, and an empty line is one empty piece", () => {
  expect(highlightLine("ab", [0, 3], 1, [0, 2, 3], captures)).toEqual([{ text: "ab" }]);
  expect(highlightLine("", [0, 1], 1, [], captures)).toEqual([{ text: "" }]);
});
