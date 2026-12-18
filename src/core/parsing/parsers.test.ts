import { expect, test } from "vitest";
import { loadParsers } from "./parsers.ts";

const parsers = await loadParsers();

// Decodes flat triples to "text:capture" strings.
function highlighted(language: "typescript" | "tsx" | "javascript", text: string) {
  const triples = parsers.analyse(language, text)?.highlights;
  if (triples === undefined) return undefined;
  const found: string[] = [];
  for (let position = 0; position < triples.length; position += 3) {
    const [start = 0, end = 0, capture = 0] = triples.slice(position, position + 3);
    found.push(`${text.slice(start, end)}:${parsers.captures[capture]}`);
  }
  return found;
}

test("captures are sorted and unique", () => {
  expect(parsers.captures).toEqual([...new Set(parsers.captures)].toSorted());
  expect(parsers.captures).toContain("keyword");
});

test("highlights are sorted by start and never overlap", () => {
  const triples =
    parsers.analyse("typescript", "export function f(a: string) { return `x${a}`; }\n")
      ?.highlights ?? [];
  const spans = Array.from({ length: triples.length / 3 }, (_, n) => [
    triples[n * 3] ?? 0,
    triples[n * 3 + 1] ?? 0,
  ]);
  expect(spans.length).toBeGreaterThan(5);
  spans.forEach(([start = 0, end = 0], n) => {
    expect(end).toBeGreaterThan(start);
    expect(start).toBeGreaterThanOrEqual(spans[n - 1]?.[1] ?? 0);
  });
});

test("a specific pattern beats the generic identifier capture for the same range", () => {
  const found = highlighted("javascript", "function foo() {}\nfoo(1);\nnew Foo();\n") ?? [];
  expect(found).toContain("foo:function");
  expect(found).toContain("Foo:constructor");
  expect(found).not.toContain("foo:variable");
});

test("offsets count UTF-16 code units", () => {
  expect(highlighted("javascript", 'const s = "😀"; const n = 1;')).toContain("1:number");
});

test("JSX parses in tsx and javascript but not typescript", () => {
  const source = "const a = <div />;\n";
  expect(highlighted("tsx", source)).toBeDefined();
  expect(highlighted("javascript", source)).toBeDefined();
  expect(highlighted("typescript", source)).toBeUndefined();
});

test("a syntax error, or a missing token, is unparseable", () => {
  expect(parsers.analyse("typescript", "const = 1;")).toBeUndefined();
  expect(parsers.analyse("javascript", "function f( {")).toBeUndefined();
});

test("only the parsed languages have a grammar", () => {
  expect(["typescript", "tsx", "javascript"].map((l) => parsers.hasGrammar(l))).toEqual([
    true,
    true,
    true,
  ]);
  expect(parsers.hasGrammar("html")).toBe(false);
  expect(parsers.hasGrammar("css")).toBe(false);
});

test("equal text is analysed once", () => {
  const source = "export const a = 1;\n";
  expect(parsers.analyse("typescript", source)).toBe(parsers.analyse("typescript", source));
});
