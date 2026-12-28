import { expect, test } from "vitest";
import { loadParsers } from "./parsers.ts";

const parsers = await loadParsers();
const specifiers = (language: "css" | "html", text: string) => [
  ...new Set(parsers.imports(language, text)?.references.map((reference) => reference.specifier)),
];
const entities = (language: "html" | "css", text: string) =>
  parsers.analyse(language, text)?.entities.map(({ kind, name }) => [kind, name]);

test("HTML elements with an id are entities named #id; duplicates merge", () => {
  const analysis = parsers.analyse("html", '<div id="a"><p id="b"></p></div>\n<p id="b"></p>');
  expect(
    analysis?.entities.map(({ name, startLine, endLine }) => [name, startLine, endLine]),
  ).toEqual([
    ["#a", 1, 1],
    ["#b", 1, 2],
  ]);
});

test("CSS rules are named by selector text, prefixed by their at-rules, whitespace collapsed", () => {
  expect(
    entities(
      "css",
      "@media (min-width:  1px)  {\n  .a,\n  .b { color: red }\n}\n.a {}\n@keyframes spin { from { opacity: 0 } }",
    ),
  ).toEqual([
    ["rule", "@media (min-width: 1px) .a, .b"],
    ["rule", ".a"],
    ["keyframes", "spin"],
  ]);
});

test("repeated selectors in one at-rule context become one entity", () => {
  expect(entities("css", ".a { color: red }\n.a { margin: 0 }")).toEqual([["rule", ".a"]]);
});

test("HTML imports are script src and link href values; CSS imports are @import targets", () => {
  expect(
    specifiers(
      "html",
      '<link href="a.css" rel="stylesheet"><script src="./b.js"></script><script>1</script><script src="./b.js"></script>',
    ),
  ).toEqual(["a.css", "./b.js"]);
  expect(specifiers("css", '@import "a.css";\n@import url(b.css);\n@import url("c.css");')).toEqual(
    ["a.css", "b.css", "c.css"],
  );
});

test("valid or broken HTML and CSS is never unparseable and keeps its facts", () => {
  const html = parsers.analyse("html", '<p id="a">a & b < c</p>\n<div id="b">\n<p>open');
  expect(html?.entities.map(({ name, startLine, endLine }) => [name, startLine, endLine])).toEqual([
    ["#a", 1, 1],
    ["#b", 2, 3],
  ]);
  expect(html?.highlights.length).toBeGreaterThan(0);
  const css = parsers.analyse(
    "css",
    "@media (width >= 600px) {\n  .a { color: red }\n}\n.b { --x: { a: b } }\n.c { color: ",
  );
  expect(css?.entities.map(({ name }) => name)).toEqual(["@media (width >= 600px) .a", ".b", ".c"]);
  expect(css?.contracts.map(({ name }) => name)).toEqual([".a", ".b", "--x", ".c"]);
});

test("nested CSS rules carry their parent selector, so equal inner selectors stay apart", () => {
  expect(
    entities("css", ".card { &:hover { color: red } }\n.b { &:hover { color: red } }"),
  ).toEqual([
    ["rule", ".card"],
    ["rule", ".card &:hover"],
    ["rule", ".b"],
    ["rule", ".b &:hover"],
  ]);
});

test("custom properties inside at-rules nested in a rule are declared by it", () => {
  const css = parsers.analyse("css", ".p { --x: 1; @media (min-width: 1px) { --y: 2 } }");
  expect(
    css?.contracts.filter(({ kind }) => kind === "css-custom-property").map(({ name }) => name),
  ).toEqual(["--x", "--y"]);
});

test("nested rules without & are read, with declarations around them", () => {
  const css = parsers.analyse(
    "css",
    ".a { .b { color: red } color: blue; > .c { --y: 1 } }\ndiv { span {} }\n.d { @media (x) { .e { --z: 1 } } }",
  );
  expect(css?.entities.map(({ name }) => name)).toEqual([
    ".a",
    ".a .b",
    ".a > .c",
    "div",
    "div span",
    ".d",
    ".d @media (x) .e",
  ]);
  expect(css?.contracts.map(({ name }) => name).toSorted()).toEqual([
    "--y",
    "--z",
    ".a",
    ".b",
    ".c",
    ".d",
    ".e",
  ]);
});

test("deeply nested HTML is read", () => {
  const depth = 20000;
  const html = `${"<div>".repeat(depth)}<p id="deep"></p>`;
  expect(parsers.analyse("html", html)?.entities.map(({ name }) => name)).toEqual(["#deep"]);
});

test("ranges stop at the last character, not the line break after an unclosed construct", () => {
  const html = parsers.analyse("html", '<ul><li id="a">x\n\n<li id="b">y\n</ul>\n');
  expect(html?.entities.map(({ name, startLine, endLine }) => [name, startLine, endLine])).toEqual([
    ["#a", 1, 1],
    ["#b", 3, 3],
  ]);
  const css = parsers.analyse("css", ".c { color: red\n\n\n");
  expect(css?.entities.map(({ startLine, endLine }) => [startLine, endLine])).toEqual([[1, 1]]);
});
