import { expect, test } from "vitest";
import { loadParsers } from "./parsers.ts";

const parsers = await loadParsers();

test("every literal module reference is found once, in source order", () => {
  const source = [
    'import a from "./a";',
    "import { b } from './b';",
    'import "./side-effect";',
    'import type { T } from "./types";',
    'export { c } from "./c";',
    'export * from "./d";',
    'import e = require("./e");',
    'const f = require("./f");',
    'const g = () => import("./g");',
    'import again from "./a";',
    "",
  ].join("\n");
  expect(parsers.imports("typescript", source)).toEqual([
    "./a",
    "./b",
    "./side-effect",
    "./types",
    "./c",
    "./d",
    "./e",
    "./f",
    "./g",
  ]);
});

test("computed specifiers and local exports are ignored", () => {
  const source =
    "const n = './x';\nrequire(n);\nimport(`./${n}`);\nexport const a = 1;\nexport { a as b };\n";
  expect(parsers.imports("javascript", source)).toEqual([]);
});

test("a syntax error gives undefined", () => {
  expect(parsers.imports("typescript", 'import a from "./a"; const = ;')).toBeUndefined();
});

test("a syntax error in HTML or CSS gives undefined", () => {
  expect(parsers.imports("css", '@import "a.css"; .a { color: ')).toBeUndefined();
  expect(parsers.imports("html", '<script src="a.js"></script><p>a < b</p>')).toBeUndefined();
});
