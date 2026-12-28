import type { ModuleReference } from "../parsing/extract-imports.ts";
import type { Range } from "../model/change-model.ts";

export type ResolvedReference = ModuleReference & { to: string };

export type SideModules = {
  modules: ReadonlyMap<string, { references: ResolvedReference[]; commonjs: boolean }>;
  // The names a file exports itself; they win over names behind its `export *`.
  declaredNames(path: string): ReadonlySet<string>;
};

export type Importers = Map<string, { from: string; reference: ResolvedReference }[]>;

export function importersOf(modules: SideModules["modules"]): Importers {
  const importers: Importers = new Map();
  for (const [from, { references }] of modules) {
    for (const reference of references) {
      const known = importers.get(reference.to) ?? [];
      importers.set(reference.to, [...known, { from, reference }]);
    }
  }
  return importers;
}

export type Found = Map<string, Range[]>;

function add(found: Found, path: string, lines: Range) {
  const known = found.get(path) ?? [];
  if (!known.some((range) => range.startLine === lines.startLine)) {
    found.set(path, [...known, lines]);
  }
}

// The files that import `name` from `path`, following whatever hands it on, renames included.
export function consumersOfName(
  side: SideModules,
  importers: Importers,
  path: string,
  name: string,
  found: Found = new Map(),
): Found {
  const pending = [{ path, name }];
  const visited = new Set<string>();
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const key = `${next.path}\0${next.name}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const commonjs = side.modules.get(next.path)?.commonjs === true;
    for (const { from, reference } of importers.get(next.path) ?? []) {
      const { names } = reference;
      if (
        names.includes(next.name) ||
        names.includes("*") ||
        (commonjs && names.includes("default"))
      ) {
        add(found, from, reference.lines);
      }
      for (const passed of reference.passedOn) {
        if (passed.name === "*" && passed.as === "*") {
          const handedOn = next.name !== "default" || passed.withDefault === true;
          if (handedOn && !side.declaredNames(from).has(next.name)) {
            pending.push({ path: from, name: next.name });
          }
        } else if (passed.name === "*" || passed.name === next.name) {
          pending.push({ path: from, name: passed.as });
        }
      }
    }
  }
  found.delete(path);
  return found;
}

// Direct importers, except those that only hand names on, plus whoever imports one of its exports.
export function consumersOfFile(side: SideModules, importers: Importers, path: string): Found {
  const found: Found = new Map();
  for (const { from, reference } of importers.get(path) ?? []) {
    if (reference.names.length > 0 || reference.passedOn.length === 0) {
      add(found, from, reference.lines);
    }
  }
  for (const name of side.declaredNames(path)) {
    consumersOfName(side, importers, path, name, found);
  }
  found.delete(path);
  return found;
}
