import { languageOf } from "../changes/classify.ts";
import type { FileChange, ImportEdge, NeighbourFile } from "../model/change-model.ts";
import type { Parsers } from "../parsing/parsers.ts";
import { compareUtf8 } from "../sorting.ts";
import { decodeText } from "../snapshot/decode.ts";
import type { SnapshotEntry } from "../snapshot/commit-snapshot.ts";
import type { Snapshot } from "../snapshot/snapshot.ts";
import { describeNeighbour } from "./describe-neighbour.ts";
import { resolveAsset, resolveImport } from "./resolve-import.ts";
import { configFor, parseConfig, type ProjectConfig, resolutionOptions } from "./tsconfig.ts";

export type Graph = {
  neighbours: NeighbourFile[];
  graph: { base: ImportEdge[]; head: ImportEdge[] };
};

const configFile = /(?:^|\/)(?:ts|js)config[^/]*\.json$/;

// Import edges of both snapshots (R14), the unchanged files next to changed ones (R13), and the
// edges between changed files and neighbours. Resolution looks only at each snapshot's file list.
export async function buildGraph(
  base: Snapshot,
  head: Snapshot,
  files: readonly FileChange[],
  parsers: Parsers,
): Promise<Graph> {
  const [baseEdges, headEdges] = await Promise.all([
    snapshotEdges(base, parsers),
    snapshotEdges(head, parsers),
  ]);
  const changedBase = new Set(
    files.filter((file) => file.status !== "new").map((file) => file.previousPath ?? file.path),
  );
  const changedHead = new Set(
    files.filter((file) => file.status !== "removed").map((file) => file.path),
  );
  const changedAny = new Set([...changedBase, ...changedHead]);

  const neighbourPaths = new Set<string>();
  for (const { from, to } of [...baseEdges, ...headEdges]) {
    if (changedAny.has(from) && !changedAny.has(to)) neighbourPaths.add(to);
    if (changedAny.has(to) && !changedAny.has(from)) neighbourPaths.add(from);
  }
  const keep = (edges: ImportEdge[], changed: Set<string>) =>
    edges
      .filter(({ from, to }) =>
        [from, to].every((path) => changed.has(path) || neighbourPaths.has(path)),
      )
      .toSorted(
        (first, second) => compareUtf8(first.from, second.from) || compareUtf8(first.to, second.to),
      );

  const neighbourEntries = head.entries.filter((entry) => neighbourPaths.has(entry.path));
  const bytes = await head.readBytes(neighbourEntries);
  return {
    neighbours: neighbourEntries.map((entry) =>
      describeNeighbour(entry, bytes.get(entry) ?? Buffer.alloc(0), parsers),
    ),
    graph: { base: keep(baseEdges, changedBase), head: keep(headEdges, changedHead) },
  };
}

async function snapshotEdges(snapshot: Snapshot, parsers: Parsers): Promise<ImportEdge[]> {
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
  const modules = snapshot.entries.filter(isModule);
  const configs = await loadConfigs(snapshot, paths);
  const bytes = await snapshot.readBytes(modules);
  const edges = new Map<string, ImportEdge>();
  for (const entry of modules) {
    const language = languageOf(entry.path);
    const text = decodeText(bytes.get(entry) ?? Buffer.alloc(0));
    const specifiers =
      language === undefined || text === undefined ? undefined : parsers.imports(language, text);
    const config = configFor(entry.path, paths, configs);
    const options = config ? resolutionOptions(config, configs) : {};
    for (const specifier of specifiers ?? []) {
      const to =
        language === "html" || language === "css"
          ? resolveAsset(specifier, entry.path, paths, language === "html")
          : resolveImport(specifier, entry.path, paths, options);
      if (to !== undefined && to !== entry.path)
        edges.set(`${entry.path}\0${to}`, { from: entry.path, to });
    }
  }
  return [...edges.values()];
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
