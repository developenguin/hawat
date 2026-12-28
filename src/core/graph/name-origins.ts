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
  // Nothing to ask, so TypeScript's program isn't started.
  if (paths.length === 0) return use(() => new Map());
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
  // What a file exports, before looking behind the whole modules it passes on as one object.
  type Direct = { origins: Origin[]; namespaces: string[] };
  const read = new Map<string, Map<string, Direct>>();
  const known = new Map<string, Map<string, Origin[]>>();

  const directExports = (path: string) => {
    const cached = read.get(path);
    if (cached) return cached;
    const name = virtual.get(path);
    const source = name === undefined ? undefined : program.getSourceFile(name);
    const module = source && checker.getSymbolOfNode(source);
    const found = new Map(
      (module ? checker.getExportsOfModule(module) : []).map((symbol) => [
        symbol.name,
        followed(symbol),
      ]),
    );
    read.set(path, found);
    return found;
  };

  const followed = (symbol: TsSymbol): Direct => {
    const direct: Direct = { origins: [], namespaces: [] };
    const visited = new Set<number>();
    let next: TsSymbol | undefined = symbol;
    while (next && !visited.has(next.id)) {
      visited.add(next.id);
      for (const declaration of next.declarations ?? []) {
        const path = real.get(declaration.path);
        if (path === undefined) continue;
        if (declaration.kind === SyntaxKind.SourceFile) direct.namespaces.push(path);
        else direct.origins.push({ path, name: next.name });
      }
      next = next.flags & SymbolFlags.Alias ? checker.getImmediateAliasedSymbol(next) : undefined;
    }
    return direct;
  };

  // A namespace gives every name behind it, and behind the namespaces in it, which may run in a
  // circle.
  const withNamespaces = ({ origins, namespaces }: Direct): Origin[] => {
    const all = [...origins];
    const files = new Set(namespaces);
    // A set also visits what is added while it is being walked.
    for (const path of files) {
      all.push({ path, name: "*" });
      for (const inner of directExports(path).values()) {
        for (const origin of inner.origins) all.push(origin);
        for (const file of inner.namespaces) files.add(file);
      }
    }
    return all;
  };

  const exportsOf = (path: string) => {
    let found = known.get(path);
    if (found === undefined) {
      found = new Map(
        [...directExports(path)].map(([name, direct]) => [name, withNamespaces(direct)]),
      );
      known.set(path, found);
    }
    return found;
  };

  return exportsOf;
}
