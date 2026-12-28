import type { ModuleReference } from "../parsing/extract-imports.ts";
import { type ExportsOf, withExports } from "./name-origins.ts";

export type ResolvedReference = ModuleReference & { to: string };

export type SideModules = {
  modules: ReadonlyMap<string, { references: ResolvedReference[]; commonjs: boolean }>;
  // The text of every TS and JS file.
  sources: ReadonlyMap<string, string>;
  resolve: (specifier: string, from: string) => string | undefined;
};

// A statement by which a consumer takes something, and the name it asks that module for: "*" for
// any of them, none for a side-effect import.
export type Take = { reference: ResolvedReference; sought?: string };

export type Found = Map<string, Take[]>;

export type ConsumerIndex = {
  // The files that import `name` from `path`, however it was handed on.
  ofName(path: string, name: string): Found;
  // Direct importers, except those that only hand names on, plus whoever imports one of its exports.
  ofFile(path: string): Found;
};

type Importer = { from: string; reference: ResolvedReference };

// Takes per exporting file and name; the name "*" holds those that take every name.
type Takes = Map<string, Map<string, { from: string; take: Take }[]>>;

function push<Key, Value>(map: Map<Key, Value[]>, key: Key, value: Value) {
  const known = map.get(key);
  if (known) known.push(value);
  else map.set(key, [value]);
}

function add(found: Found, path: string, take: Take) {
  push(found, path, take);
}

function importersOf(modules: SideModules["modules"]) {
  const importers = new Map<string, Importer[]>();
  for (const [from, { references }] of modules) {
    for (const reference of references) push(importers, reference.to, { from, reference });
  }
  return importers;
}

export function indexConsumers(side: SideModules): ConsumerIndex {
  const importers = importersOf(side.modules);
  // Names can't be traced through an old-style file or into one that isn't code.
  const untraceable = (path: string) =>
    !side.sources.has(path) || side.modules.get(path)?.commonjs === true;
  const takes = withExports(side.sources, side.resolve, (exportsOf) =>
    takesOf(side.modules, exportsOf, untraceable),
  );

  // Walks every file that hands `path` on. Once that passes an old-style or non-code file, names
  // can't be traced, and whoever imports from there takes it whole.
  const beyond = (path: string, found: Found, sought?: string) => {
    const pending = [{ at: path, untraced: untraceable(path) }];
    const visited = new Set<string>();
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      const { at, untraced } = next;
      for (const { from, reference } of importers.get(at) ?? []) {
        if (untraced && at !== path) {
          for (const name of reference.names)
            add(found, from, { reference, sought: sought ?? name });
        }
        if (reference.passedOn.length === 0) continue;
        const behind = untraced || side.modules.get(from)?.commonjs === true;
        const key = `${behind}\0${from}`;
        if (!visited.has(key)) {
          visited.add(key);
          pending.push({ at: from, untraced: behind });
        }
      }
    }
  };

  return {
    ofName: (path, name) => {
      const found: Found = new Map();
      const byName = takes.get(path);
      for (const key of new Set([name, "*"])) {
        for (const { from, take } of byName?.get(key) ?? []) {
          add(found, from, take.sought === "*" ? { ...take, sought: name } : take);
        }
      }
      beyond(path, found);
      found.delete(path);
      return found;
    },
    ofFile: (path) => {
      const found: Found = new Map();
      for (const { from, reference } of importers.get(path) ?? []) {
        if (reference.names.length > 0) add(found, from, { reference, sought: "*" });
        else if (reference.passedOn.length === 0) add(found, from, { reference });
      }
      for (const list of takes.get(path)?.values() ?? []) {
        for (const { from, take } of list) add(found, from, take);
      }
      beyond(path, found, "*");
      found.delete(path);
      return found;
    },
  };
}

function takesOf(
  modules: SideModules["modules"],
  exportsOf: ExportsOf,
  untraceable: (path: string) => boolean,
): Takes {
  const takes: Takes = new Map();
  const note = (path: string, name: string, from: string, take: Take) => {
    let byName = takes.get(path);
    if (byName === undefined) takes.set(path, (byName = new Map()));
    push(byName, name, { from, take });
  };
  // Notes the name on every file it is handed on through. TypeScript says which `export *` it
  // comes from, but leaves those files out of where it comes from.
  const through = (path: string, name: string, from: string, take: Take, visited: Set<string>) => {
    if (visited.has(`${path}\0${name}`)) return;
    visited.add(`${path}\0${name}`);
    note(path, name, from, take);
    for (const { to, passedOn } of modules.get(path)?.references ?? []) {
      for (const passed of passedOn) {
        if (passed.name !== "*" && passed.as === name)
          through(to, passed.name, from, take, visited);
        if (passed.name === "*" && passed.as === "*" && provides(to, path, name)) {
          through(to, name, from, take, visited);
        }
      }
    }
  };
  const provides = (star: string, path: string, name: string) => {
    const origins = exportsOf(path).get(name) ?? [];
    return (exportsOf(star).get(name) ?? []).some((found) =>
      origins.some((origin) => origin.path === found.path && origin.name === found.name),
    );
  };
  for (const [from, { references }] of modules) {
    for (const reference of references) {
      for (const sought of reference.names) {
        const take = { reference, sought };
        const exported = exportsOf(reference.to);
        const visited = new Set<string>();
        if (sought === "*" || untraceable(reference.to)) note(reference.to, "*", from, take);
        for (const name of sought === "*" ? exported.keys() : [sought]) {
          through(reference.to, name, from, take, visited);
          for (const origin of exported.get(name) ?? []) {
            through(origin.path, origin.name, from, take, visited);
          }
        }
      }
    }
  }
  return takes;
}
