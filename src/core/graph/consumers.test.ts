import { expect, test } from "vitest";
import { loadParsers } from "../parsing/parsers.ts";
import { indexConsumers } from "./consumers.ts";

const parsers = await loadParsers();

// Sources keyed by path without extension; specifiers are those keys.
function indexOf(sources: Record<string, string>) {
  const resolve = (specifier: string) =>
    specifier in sources || specifier === "logo" ? specifier : undefined;
  const modules = new Map(
    Object.entries(sources).map(([path, text]) => {
      const found = parsers.imports("typescript", text);
      if (found === undefined) throw new Error(`${path} doesn't parse`);
      const references = found.references.flatMap((reference) =>
        resolve(reference.specifier) === undefined
          ? []
          : [{ ...reference, to: reference.specifier }],
      );
      return [path, { references, commonjs: found.commonjs }] as const;
    }),
  );
  return indexConsumers({ modules, sources: new Map(Object.entries(sources)), resolve });
}

const names = (found: ReadonlyMap<string, unknown>) => [...found.keys()].toSorted();

const consumersOf = (name: string, sources: Record<string, string>) =>
  names(indexOf(sources).ofName("x", name));

const x = "export const a = 1, c = 2; export default 3;";

test("an import of the exact name, renamed or not, counts; another name doesn't", () => {
  expect(
    consumersOf("a", {
      x,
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
      x,
      namespace: 'import * as ns from "x";',
      required: 'const x = require("x");',
      dynamic: 'const load = () => import("x").then((m) => m.a);',
    }),
  ).toEqual(["dynamic", "namespace", "required"]);
});

test("a default import is the name default", () => {
  const sources = { x, app: 'import x from "x";' };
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
      x: `${x} export * from "star";`,
    }),
  ).toEqual(["app"]);
});

test("a file that imports a name and exports it again is listed, and so are its importers", () => {
  expect(
    consumersOf("a", {
      x,
      middle: 'import { a } from "x"; export { a as b };',
      app: 'import { b } from "middle";',
    }),
  ).toEqual(["app", "middle"]);
});

test("export * passes on no default and loses to a name of the file itself", () => {
  const app = 'import d, { a } from "index";';
  expect(consumersOf("default", { x, index: 'export * from "x";', app })).toEqual([]);
  expect(consumersOf("a", { x, index: 'export * from "x"; export const a = 2;', app })).toEqual([]);
});

test("module.exports = require() passes default on too", () => {
  const sources = { x, index: 'module.exports = require("x");', app: 'import d from "index";' };
  expect(consumersOf("default", sources)).toEqual(["app"]);
});

test("importers of a module passed on as one object use every name", () => {
  expect(
    consumersOf("a", {
      x,
      one: 'export * as ns from "x";',
      two: 'import * as ns from "x"; export { ns };',
      first: 'import { ns } from "one";',
      second: 'import { ns } from "two";',
    }),
  ).toEqual(["first", "second", "two"]);
});

test("a file's consumers are its importers and those of its exports, not mere passers-on", () => {
  const index = indexOf({
    x,
    index: 'export * from "x";',
    app: 'import { a } from "index";',
    direct: 'import "x";',
  });
  expect(names(index.ofFile("x"))).toEqual(["app", "direct"]);
});

test("a file is never its own consumer", () => {
  expect(
    consumersOf("a", { index: 'export * from "x";', x: `${x} import { a } from "index";` }),
  ).toEqual([]);
});

test("names behind a second index file are followed", () => {
  const index = indexOf({
    x,
    inner: 'export * from "x";',
    outer: 'export * from "inner";',
    app: 'import { a } from "outer";',
    unrelated: 'import { b } from "outer";',
  });
  expect(names(index.ofFile("inner"))).toEqual(["app"]);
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
  expect(consumersOf("a", { x, app: 'const v = 1 as import("x").c;' })).toEqual([]);
});

test("a file without known exports is followed through the names it is passed on as", () => {
  const index = indexOf({
    index: 'export { default as Logo } from "logo"; export * as data from "logo";',
    outer: 'export * from "index";',
    logoUser: 'import { Logo } from "outer";',
    dataUser: 'import { data } from "index";',
  });
  expect(names(index.ofFile("logo"))).toEqual(["dataUser", "logoUser"]);
});

test("a module taken with import = require and exported again is handed on", () => {
  expect(
    consumersOf("a", {
      x,
      middle: 'import y = require("x"); export { y };',
      app: 'import { y } from "middle";',
    }),
  ).toEqual(["app", "middle"]);
});

test("files that pass a name round in a circle end the walk", () => {
  expect(
    consumersOf("a", {
      x: `${x} export * from "index";`,
      index: 'export * from "x"; export { a as a } from "x";',
      app: 'import { a } from "index";',
    }),
  ).toEqual(["app"]);
});

test("a direct importer that exports an unnamed file again stays listed", () => {
  const index = indexOf({
    middle: 'import Logo from "logo"; export { Logo };',
    app: 'import { Logo } from "middle";',
  });
  expect(names(index.ofFile("logo"))).toEqual(["app", "middle"]);
});

test("files that pass each other on as whole objects give every name behind both", () => {
  const sources = {
    x,
    p: 'export * as q from "q"; export * from "x";',
    q: 'export * as p from "p";',
    viaQ: 'import { p } from "q";',
    viaP: 'import { q } from "p";',
  };
  expect(consumersOf("a", sources)).toEqual(["viaP", "viaQ"]);
});

test("an imported default export of something imported is handed on", () => {
  const index = indexOf({
    middle: 'import Logo from "logo"; export default Logo;',
    app: 'import Logo from "middle";',
  });
  expect(names(index.ofFile("logo"))).toEqual(["app", "middle"]);
});

test("a file that hands a name on both ways is walked for each", () => {
  const sources = {
    x,
    index: 'export * from "x"; export * from "old";',
    old: 'module.exports = require("x");',
    app: 'import { z } from "index";',
  };
  expect(consumersOf("a", sources)).toContain("app");
});

test("a require() a function makes when called hands nothing on", () => {
  const sources = {
    x,
    lazy: 'exports.load = () => require("x");',
    app: 'import "lazy"; import l from "lazy";',
  };
  expect(consumersOf("a", sources)).toEqual(["lazy"]);
});
