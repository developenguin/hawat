import { expect, test } from "vitest";
import { loadParsers } from "../parsing/parsers.ts";
import { consumersOfFile, consumersOfName, importersOf, type SideModules } from "./consumers.ts";

const parsers = await loadParsers();

// Sources keyed by path without extension; specifiers are those keys.
function sideOf(sources: Record<string, string>, declared: Record<string, string[]> = {}) {
  const modules = new Map(
    Object.entries(sources).map(([path, text]) => {
      const found = parsers.imports("typescript", text);
      if (found === undefined) throw new Error(`${path} doesn't parse`);
      const references = found.references.map((reference) => ({
        ...reference,
        to: reference.specifier,
      }));
      return [path, { references, commonjs: found.commonjs }] as const;
    }),
  );
  const side: SideModules = {
    modules,
    declaredNames: (path) => new Set(declared[path] ?? []),
  };
  return { side, importers: importersOf(modules) };
}

const usersOf = (name: string, sources: Record<string, string>, declared = {}) => {
  const { side, importers } = sideOf(sources, declared);
  return [...consumersOfName(side, importers, "x", name).keys()].toSorted();
};

test("an import of the exact name, renamed or not, counts; another name doesn't", () => {
  expect(
    usersOf("a", {
      named: 'import { a } from "x";',
      renamed: 'import { a as b } from "x";',
      typed: 'import type { a } from "x";',
      inType: 'let v: import("x").a;',
      other: 'import { c } from "x";',
      sideEffect: 'import "x";',
    }),
  ).toEqual(["inType", "named", "renamed", "typed"]);
});

test("taking the whole module counts for every name", () => {
  expect(
    usersOf("a", {
      namespace: 'import * as ns from "x";',
      required: 'const x = require("x");',
      dynamic: 'const load = () => import("x").then((m) => m.a);',
    }),
  ).toEqual(["dynamic", "namespace", "required"]);
});

test("a default import is the name default", () => {
  const sources = { user: 'import x from "x";' };
  expect(usersOf("default", sources)).toEqual(["user"]);
  expect(usersOf("a", sources)).toEqual([]);
});

test("a default import of a CommonJS file takes every name", () => {
  expect(usersOf("a", { x: "exports.a = 1;", user: 'import x from "x";' })).toEqual(["user"]);
});

test("names are followed through files that hand them on, renames and cycles included", () => {
  expect(
    usersOf("a", {
      index: 'export { a as b } from "x";',
      star: 'export * from "index";',
      user: 'import { b } from "star";',
      x: 'export * from "star";',
    }),
  ).toEqual(["user"]);
});

test("a file that imports a name and exports it again is listed, and so are its importers", () => {
  expect(
    usersOf("a", {
      middle: 'import { a } from "x"; export { a as b };',
      user: 'import { b } from "middle";',
    }),
  ).toEqual(["middle", "user"]);
});

test("export * passes on no default and loses to a name of the file itself", () => {
  const sources = { index: 'export * from "x";', user: 'import d, { a } from "index";' };
  expect(usersOf("default", sources)).toEqual([]);
  expect(usersOf("a", sources, { index: ["a"] })).toEqual([]);
});

test("module.exports = require() passes default on too", () => {
  expect(
    usersOf("default", {
      index: 'module.exports = require("x");',
      user: 'import d from "index";',
    }),
  ).toEqual(["user"]);
});

test("importers of a module passed on as one object use every name", () => {
  expect(
    usersOf("a", {
      one: 'export * as ns from "x";',
      two: 'import * as ns from "x"; export { ns };',
      first: 'import { ns } from "one";',
      second: 'import { ns } from "two";',
    }),
  ).toEqual(["first", "second", "two"]);
});

test("a file's consumers are its importers and those of its exports, not mere passers-on", () => {
  const { side, importers } = sideOf(
    {
      index: 'export * from "x";',
      user: 'import { a } from "index";',
      direct: 'import "x";',
    },
    { x: ["a"] },
  );
  expect([...consumersOfFile(side, importers, "x").keys()].toSorted()).toEqual(["direct", "user"]);
});

test("a file is never its own consumer", () => {
  expect(usersOf("a", { index: 'export * from "x";', x: 'import { a } from "index";' })).toEqual(
    [],
  );
});
