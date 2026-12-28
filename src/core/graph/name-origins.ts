import { SyntaxKind } from "typescript/ast";
import { createFileSystem } from "typescript/fs";
import {
  API,
  type Checker,
  ModuleKind,
  ModuleResolutionKind,
  type Program,
  ScriptTarget,
  type Symbol as TsSymbol,
  SymbolFlags,
} from "typescript/sync";

// Where an imported name comes from: the file and name of every step it was handed on through.
export type Origin = { path: string; name: string };

// The exported names of each file, "export *" and namespaces included, as TypeScript sees them.
export type ExportsOf = (path: string) => ReadonlyMap<string, readonly Origin[]>;

type Resolve = (specifier: string, from: string) => string | undefined;

const extension = /(?:\.d)?\.[cm]?[jt]sx?$/;

// Runs `use` over one in-memory TypeScript program of the given TS and JS sources. Files get
// numbered virtual names, so no real path has to be a legal one, and `resolve` alone decides what
// an import means: nothing is looked up on disk.
export function withExports<Result>(
  sources: ReadonlyMap<string, string>,
  resolve: Resolve,
  use: (exportsOf: ExportsOf) => Result,
): Result {
  const paths = [...sources.keys()];
  const virtual = new Map(
    paths.map((path, at) => [path, `/s/${at}/m${extension.exec(path)?.[0] ?? ".ts"}`]),
  );
  const real = new Map(paths.map((path) => [virtual.get(path), path]));
  const api = new API({ cwd: "/" });
  try {
    const compilerOptions = {
      allowJs: true,
      noLib: true,
      noEmit: true,
      types: [],
      module: ModuleKind.ESNext,
      moduleResolution: ModuleResolutionKind.Bundler,
      target: ScriptTarget.ESNext,
    };
    const moduleResolver = api.createModuleResolver(compilerOptions, {
      resolveModuleName: (specifier, folder) => {
        const from = paths[Number(folder.split("/")[2])];
        const to = from === undefined ? undefined : virtual.get(resolve(specifier, from) ?? "");
        return to === undefined ? {} : { resolvedFileName: to };
      },
    });
    const snapshot = api.createSnapshot({
      fileSystem: createFileSystem(
        paths.map((path) => [virtual.get(path) ?? "", sources.get(path) ?? ""]),
      ),
      createPrograms: [
        { rootFiles: [...virtual.values()], compilerOptions, options: { moduleResolver } },
      ],
    });
    const project = snapshot.getProjects()[0];
    if (project === undefined) return use(() => new Map());
    return use(reader(project.program, project.checker, virtual, real));
  } finally {
    api.close();
  }
}

function reader(
  program: Program,
  checker: Checker,
  virtual: ReadonlyMap<string, string>,
  real: ReadonlyMap<string | undefined, string>,
): ExportsOf {
  const known = new Map<string, Map<string, Origin[]>>();

  const exportsOf = (path: string): Map<string, Origin[]> => {
    const cached = known.get(path);
    if (cached) return cached;
    const found = new Map<string, Origin[]>();
    // Set before filling, so that namespaces passed round in a circle end.
    known.set(path, found);
    const name = virtual.get(path);
    const source = name === undefined ? undefined : program.getSourceFile(name);
    const module = source && checker.getSymbolOfNode(source);
    for (const symbol of module ? checker.getExportsOfModule(module) : []) {
      found.set(symbol.name, originsOf(symbol));
    }
    return found;
  };

  const originsOf = (symbol: TsSymbol): Origin[] => {
    const origins: Origin[] = [];
    const visited = new Set<number>();
    let next: TsSymbol | undefined = symbol;
    while (next && !visited.has(next.id)) {
      visited.add(next.id);
      for (const declaration of next.declarations ?? []) {
        const path = real.get(declaration.path);
        if (path === undefined) continue;
        // A whole module passed on as one object: every name behind it.
        if (declaration.kind === SyntaxKind.SourceFile) {
          origins.push({ path, name: "*" }, ...[...exportsOf(path).values()].flat());
        } else origins.push({ path, name: next.name });
      }
      next = next.flags & SymbolFlags.Alias ? checker.getImmediateAliasedSymbol(next) : undefined;
    }
    return origins;
  };

  return exportsOf;
}
