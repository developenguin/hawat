import { languageOf } from "../changes/classify.ts";
import type {
  Consumer,
  ContractChange,
  ContractKind,
  FileChange,
  ImportEdge,
  NeighbourFile,
  Range,
  UnlinkedFile,
} from "../model/change-model.ts";
import type { Parsers } from "../parsing/parsers.ts";
import type { ModuleReference } from "../parsing/extract-imports.ts";
import { compareUtf8 } from "../sorting.ts";
import { decodeText } from "../snapshot/decode.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import type { Snapshot } from "../snapshot/snapshot.ts";
import {
  consumersOfFile,
  consumersOfName,
  type Found,
  type Importers,
  importersOf,
  type ResolvedReference,
  type SideModules,
  type Take,
} from "./consumers.ts";
import { describeNeighbour } from "./describe-neighbour.ts";
import { resolveAsset, resolveImport } from "./resolve-import.ts";
import { configFor, parseConfig, type ProjectConfig, resolutionOptions } from "./tsconfig.ts";

export type Graph = {
  files: FileChange[];
  contracts: ContractChange[];
  neighbours: NeighbourFile[];
  graph: { base: ImportEdge[]; head: ImportEdge[] };
};

const configFile = /(?:^|\/)(?:ts|js)config[^/]*\.json$/;

// Kinds other files take in by name.
const trackedKinds = new Set<ContractKind>([
  "function",
  "class",
  "variable",
  "object",
  "namespace",
  "type",
  "interface",
  "enum",
  "component",
  "re-export",
]);

// Import edges of both snapshots (R14), who consumes each changed file and contract, the unchanged
// files next to changed ones (R13) or consuming them from further away, and the edges between all
// these. Resolution looks only at each snapshot's file list.
export async function buildGraph(
  base: Snapshot,
  head: Snapshot,
  files: readonly UnlinkedFile[],
  contracts: readonly ContractChange[],
  parsers: Parsers,
): Promise<Graph> {
  const [baseSide, headSide] = await Promise.all([
    readSide(base, parsers),
    readSide(head, parsers),
  ]);
  const changedBase = new Set(
    files.filter((file) => file.status !== "new").map((file) => file.previousPath ?? file.path),
  );
  const changedHead = new Set(
    files.filter((file) => file.status !== "removed").map((file) => file.path),
  );
  const changedAny = new Set([...changedBase, ...changedHead]);
  const link = linker(files, baseSide, headSide);
  const linkedFiles = files.map((file) => ({
    ...file,
    consumers: link(
      { base: file.previousPath ?? file.path, head: file.path },
      (side, importers, path) => consumersOfFile(side, importers, path),
    ),
  }));
  const linkedContracts = contracts.map((contract) =>
    trackedKinds.has(contract.kind)
      ? {
          ...contract,
          consumers: link({ base: contract.path, head: contract.path }, (side, importers, path) =>
            contract.kind === "re-export" && contract.name === "*"
              ? consumersOfFile(side, importers, path)
              : consumersOfName(side, importers, path, contract.name),
          ),
        }
      : contract,
  );

  const baseEdges = edgesOf(baseSide);
  const headEdges = edgesOf(headSide);
  const neighbourPaths = new Set<string>();
  for (const { from, to } of [...baseEdges, ...headEdges]) {
    if (changedAny.has(from) && !changedAny.has(to)) neighbourPaths.add(to);
    if (changedAny.has(to) && !changedAny.has(from)) neighbourPaths.add(from);
  }
  const offMap = new Set(
    [...linkedFiles, ...linkedContracts]
      .flatMap((item) => item.consumers ?? [])
      .map((consumer) => consumer.path)
      .filter((path) => !changedAny.has(path) && !neighbourPaths.has(path)),
  );
  const keep = (edges: ImportEdge[], changed: Set<string>) =>
    edges
      .filter(({ from, to }) =>
        [from, to].every(
          (path) => changed.has(path) || neighbourPaths.has(path) || offMap.has(path),
        ),
      )
      .toSorted(
        (first, second) => compareUtf8(first.from, second.from) || compareUtf8(first.to, second.to),
      );

  const neighbourEntries = head.entries.filter(
    (entry) => neighbourPaths.has(entry.path) || offMap.has(entry.path),
  );
  const bytes = await head.readBytes(neighbourEntries);
  return {
    files: linkedFiles,
    contracts: linkedContracts,
    neighbours: neighbourEntries.map((entry) => ({
      ...describeNeighbour(entry, bytes.get(entry) ?? Buffer.alloc(0), parsers),
      ...(offMap.has(entry.path) && { offMap: true as const }),
    })),
    graph: { base: keep(baseEdges, changedBase), head: keep(headEdges, changedHead) },
  };
}

const edgesOf = ({ modules }: SideModules): ImportEdge[] => [
  ...new Map(
    [...modules].flatMap(([from, { references }]) =>
      references.map(({ to }) => [`${from}\0${to}`, { from, to }] as const),
    ),
  ).values(),
];

// `statements` also has the imports that lead nowhere in this snapshot.
type ReadSide = SideModules & { statements: ReadonlyMap<string, ModuleReference[]> };

type Find = (side: SideModules, importers: Importers, path: string) => Found;

// Looks in both snapshots, so that who imported something that is gone is found too.
function linker(files: readonly UnlinkedFile[], base: ReadSide, head: ReadSide) {
  const baseImporters = importersOf(base.modules);
  const headImporters = importersOf(head.modules);
  const renamedTo = new Map(files.map((file) => [file.previousPath ?? file.path, file.path]));
  const changed = new Set(files.map((file) => file.path));

  return (item: { base: string; head: string }, find: Find): Consumer[] => {
    const consumers = new Map<string, Consumer>();
    const note = (path: string, side: Consumer["side"], statements: { lines: Range }[]) => {
      if (path === item.head || consumers.has(path)) return;
      const lines = [...new Map(statements.map(({ lines: range }) => [range.startLine, range]))]
        .toSorted(([first], [second]) => first - second)
        .map(([, range]) => range);
      consumers.set(path, { path, changed: changed.has(path), side, lines });
    };
    for (const [path, takes] of find(head, headImporters, item.head)) {
      note(
        path,
        "head",
        takes.map(({ reference }) => reference),
      );
    }
    for (const [path, takes] of find(base, baseImporters, item.base)) {
      const headPath = renamedTo.get(path) ?? path;
      const still = (head.statements.get(headPath) ?? []).filter((statement) =>
        takes.some((take) => stillTakes(statement, take)),
      );
      if (still.length > 0) note(headPath, "head", still);
      else {
        note(
          headPath,
          "base",
          takes.map(({ reference }) => reference),
        );
      }
    }
    return [...consumers.values()].toSorted(
      (first, second) =>
        Number(first.changed) - Number(second.changed) || compareUtf8(first.path, second.path),
    );
  };
}

const stillTakes = (statement: ModuleReference, { reference, sought }: Take) =>
  statement.specifier === reference.specifier &&
  (sought === undefined ||
    (sought === "*" && statement.names.length > 0) ||
    statement.names.includes("*") ||
    statement.names.includes(sought) ||
    statement.passedOn.some((passed) => passed.name === sought));

async function readSide(snapshot: Snapshot, parsers: Parsers): Promise<ReadSide> {
  const paths = new Set(snapshot.entries.map((entry) => entry.path));
  const isModule = (entry: SnapshotEntry) => {
    const language = languageOf(entry.path);
    return (
      language !== undefined &&
      parsers.hasGrammar(language) &&
      entry.mode !== "120000" &&
      entry.mode !== "160000"
    );
  };
  const entries = snapshot.entries.filter(isModule);
  const configs = await loadConfigs(snapshot, paths);
  const bytes = await snapshot.readBytes(entries);
  const modules = new Map<string, { references: ResolvedReference[]; commonjs: boolean }>();
  const texts = new Map<string, string>();
  const statements = new Map<string, ModuleReference[]>();
  for (const entry of entries) {
    const language = languageOf(entry.path);
    const text = decodeText(bytes.get(entry) ?? Buffer.alloc(0));
    if (language === undefined || text === undefined) continue;
    const found = parsers.imports(language, text);
    if (found === undefined) continue;
    const config = configFor(entry.path, paths, configs);
    const options = config ? resolutionOptions(config, configs) : {};
    const references = found.references.flatMap((reference) => {
      const to =
        language === "html" || language === "css"
          ? resolveAsset(reference.specifier, entry.path, paths, language === "html")
          : resolveImport(reference.specifier, entry.path, paths, options);
      return to !== undefined && to !== entry.path ? [{ ...reference, to }] : [];
    });
    modules.set(entry.path, { references, commonjs: found.commonjs });
    texts.set(entry.path, text);
    statements.set(entry.path, found.references);
  }
  return {
    modules,
    statements,
    declaredNames: (path) => {
      const language = languageOf(path);
      const text = texts.get(path);
      const contracts =
        language === undefined || text === undefined
          ? []
          : (parsers.analyse(language, text)?.contracts ?? []);
      return new Set(
        contracts
          .filter((contract) => trackedKinds.has(contract.kind) && contract.name !== "*")
          .map((contract) => contract.name),
      );
    },
  };
}

// Reads the snapshot's config files and, until nothing new turns up, those they extend or
// reference.
async function loadConfigs(
  snapshot: Snapshot,
  paths: ReadonlySet<string>,
): Promise<Map<string, ProjectConfig>> {
  const entries = new Map(snapshot.entries.map((entry) => [entry.path, entry]));
  const configs = new Map<string, ProjectConfig>();
  const attempted = new Set<string>();
  const read = async (wanted: string[]): Promise<void> => {
    const found = wanted.flatMap((path) => {
      const entry = entries.get(path);
      if (entry === undefined || attempted.has(path)) return [];
      attempted.add(path);
      return [entry];
    });
    if (found.length === 0) return;
    const bytes = await snapshot.readBytes(found);
    const parsed = found.flatMap((entry) => {
      const text = decodeText(bytes.get(entry) ?? Buffer.alloc(0));
      return text === undefined ? [] : (parseConfig(entry.path, text) ?? []);
    });
    for (const config of parsed) configs.set(config.path, config);
    await read(parsed.flatMap((config) => [...config.extends, ...config.references]));
  };
  await read([...paths].filter((path) => configFile.test(path)));
  return configs;
}
