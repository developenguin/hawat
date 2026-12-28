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

const consumersOf = (name: string, sources: Record<string, string>, declared = {}) => {
  const { side, importers } = sideOf(sources, declared);
  return [...consumersOfName(side, importers, "x", name).keys()].toSorted();
};

test("an import of the exact name, renamed or not, counts; another name doesn't", () => {
  expect(
    consumersOf("a", {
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
    consumersOf("a", {
      namespace: 'import * as ns from "x";',
      required: 'const x = require("x");',
      dynamic: 'const load = () => import("x").then((m) => m.a);',
    }),
  ).toEqual(["dynamic", "namespace", "required"]);
});

test("a default import is the name default", () => {
  const sources = { app: 'import x from "x";' };
  expect(consumersOf("default", sources)).toEqual(["app"]);
  expect(consumersOf("a", sources)).toEqual([]);
});

test("a default import of a CommonJS file takes every name", () => {
  expect(consumersOf("a", { x: "exports.a = 1;", app: 'import x from "x";' })).toEqual(["app"]);
});

test("names are followed through files that hand them on, renames and cycles included", () => {
  expect(
    consumersOf("a", {
      index: 'export { a as b } from "x";',
      star: 'export * from "index";',
      app: 'import { b } from "star";',
      x: 'export * from "star";',
    }),
  ).toEqual(["app"]);
});

test("a file that imports a name and exports it again is listed, and so are its importers", () => {
  expect(
    consumersOf("a", {
      middle: 'import { a } from "x"; export { a as b };',
      app: 'import { b } from "middle";',
    }),
  ).toEqual(["app", "middle"]);
});

test("export * passes on no default and loses to a name of the file itself", () => {
  const sources = { index: 'export * from "x";', app: 'import d, { a } from "index";' };
  expect(consumersOf("default", sources)).toEqual([]);
  expect(consumersOf("a", sources, { index: ["a"] })).toEqual([]);
});

test("module.exports = require() passes default on too", () => {
  expect(
    consumersOf(
      "default",
      {
        index: 'module.exports = require("x");',
        app: 'import d from "index";',
      },
      { index: ["default"], x: ["default"] },
    ),
  ).toEqual(["app"]);
});

test("importers of a module passed on as one object use every name", () => {
  expect(
    consumersOf("a", {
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
      app: 'import { a } from "index";',
      direct: 'import "x";',
    },
    { x: ["a"] },
  );
  expect([...consumersOfFile(side, importers, "x").keys()].toSorted()).toEqual(["app", "direct"]);
});

test("a file is never its own consumer", () => {
  expect(
    consumersOf("a", { index: 'export * from "x";', x: 'import { a } from "index";' }),
  ).toEqual([]);
});

test("names behind a second index file are followed", () => {
  const { side, importers } = sideOf(
    {
      inner: 'export * from "x";',
      outer: 'export * from "inner";',
      app: 'import { a } from "outer";',
      unrelated: 'import { b } from "outer";',
    },
    { x: ["a"] },
  );
  expect([...consumersOfFile(side, importers, "inner").keys()]).toEqual(["app"]);
});

test("a passed-on default of a CommonJS file is the whole module", () => {
  expect(
    consumersOf("a", {
      x: "exports.b = 1;",
      index: 'export { default as lib } from "x";',
      app: 'import { lib } from "index";',
    }),
  ).toEqual(["app"]);
});

test("a type written with import() names one export, in any type position", () => {
  expect(consumersOf("a", { app: 'const v = 1 as import("x").b;' })).toEqual([]);
});

test("a file without known exports is followed through the names it is passed on as", () => {
  const { side, importers } = sideOf({
    index: 'export { default as Logo } from "logo"; export * as data from "logo";',
    outer: 'export * from "index";',
    logoUser: 'import { Logo } from "outer";',
    dataUser: 'import { data } from "index";',
  });
  expect([...consumersOfFile(side, importers, "logo").keys()].toSorted()).toEqual([
    "dataUser",
    "logoUser",
  ]);
});

test("a module taken with import = require and exported again is handed on", () => {
  expect(
    consumersOf("a", {
      middle: 'import y = require("x"); export { y };',
      app: 'import { y } from "middle";',
    }),
  ).toEqual(["app", "middle"]);
});

test("files that pass a name round in a circle end the walk", () => {
  expect(
    consumersOf("a", {
      x: 'export * from "index";',
      index: 'export * from "x"; export { a as a } from "x";',
      app: 'import { a } from "index";',
    }),
  ).toEqual(["app"]);
});

test("a direct importer that exports an unnamed file again stays listed", () => {
  const { side, importers } = sideOf({
    middle: 'import Logo from "logo"; export { Logo };',
    app: 'import { Logo } from "middle";',
  });
  expect([...consumersOfFile(side, importers, "logo").keys()].toSorted()).toEqual([
    "app",
    "middle",
  ]);
});
