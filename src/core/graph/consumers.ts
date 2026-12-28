import type { ModuleReference } from "../parsing/extract-imports.ts";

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
      const known = importers.get(reference.to);
      if (known) known.push({ from, reference });
      else importers.set(reference.to, [{ from, reference }]);
    }
  }
  return importers;
}

// A statement by which a consumer takes something, and the name it asks that module for: "*" for
// any of them, none for a side-effect import.
export type Take = { reference: ResolvedReference; sought?: string };

export type Found = Map<string, Take[]>;

function add(found: Found, path: string, take: Take) {
  const known = found.get(path);
  if (known) known.push(take);
  else found.set(path, [take]);
}

// Notes who takes `name` from `path`, following whatever hands it on. The name "*" stands for any
// of them, for a file whose export names aren't known.
function follow(side: SideModules, importers: Importers, path: string, name: string, found: Found) {
  const pending = [{ path, name }];
  const visited = new Set<string>();
  for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
    const key = `${next.path}\0${next.name}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const any = next.name === "*";
    const commonjs = side.modules.get(next.path)?.commonjs === true;
    // The default of a CommonJS file is the whole module.
    const wanted = new Set([next.name, "*", ...(commonjs ? ["default"] : [])]);
    for (const { from, reference } of importers.get(next.path) ?? []) {
      if (any ? reference.names.length > 0 : reference.names.some((taken) => wanted.has(taken))) {
        add(found, from, { reference, sought: next.name });
      }
      for (const passed of reference.passedOn) {
        if (passed.name === "*" && passed.as === "*") {
          const handedOn =
            passed.withDefault === true ||
            (next.name !== "default" && !side.declaredNames(from).has(next.name));
          if (handedOn) pending.push({ path: from, name: next.name });
        } else if (any || wanted.has(passed.name)) pending.push({ path: from, name: passed.as });
      }
    }
  }
}

// The files that import `name` from `path`, following whatever hands it on, renames included.
export function consumersOfName(
  side: SideModules,
  importers: Importers,
  path: string,
  name: string,
): Found {
  const found: Found = new Map();
  follow(side, importers, path, name, found);
  found.delete(path);
  return found;
}

// A file's own exports and those behind its `export *`, which never passes on a default.
function exportedNames(side: SideModules, path: string, visited = new Set<string>()): string[] {
  if (visited.has(path)) return [];
  visited.add(path);
  const behindStar = (side.modules.get(path)?.references ?? []).flatMap(({ to, passedOn }) => {
    const star = passedOn.find(({ name, as }) => name === "*" && as === "*");
    if (star === undefined) return [];
    const names = exportedNames(side, to, visited);
    return star.withDefault ? names : names.filter((name) => name !== "default");
  });
  return [...side.declaredNames(path), ...behindStar];
}

// Direct importers, except those that only hand names on, plus whoever imports one of its exports.
export function consumersOfFile(side: SideModules, importers: Importers, path: string): Found {
  const found: Found = new Map();
  for (const { from, reference } of importers.get(path) ?? []) {
    if (reference.names.length > 0) add(found, from, { reference, sought: "*" });
    else if (reference.passedOn.length === 0) add(found, from, { reference });
  }
  const names = new Set(exportedNames(side, path));
  // An image, or a file that doesn't parse, has no known names; whoever it reaches may use it.
  for (const name of names.size > 0 ? names : ["*"]) follow(side, importers, path, name, found);
  found.delete(path);
  return found;
}
