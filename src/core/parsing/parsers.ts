import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Language as TreeSitterLanguage, type Node, Parser, Query } from "web-tree-sitter";
import { type ExtractedEntity, extractEntities } from "./extract-entities.ts";
import { extractContracts, type ExtractedContract } from "./extract-contracts.ts";
import { analyseCss, cssImports } from "./extract-css.ts";
import { analyseHtml, htmlImports } from "./extract-html.ts";
import { extractImports, type ModuleImports } from "./extract-imports.ts";
import type { Language } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";

export type Parsers = {
  // Highlight capture names, sorted: the model's `captures` table.
  captures: string[];
  hasGrammar(language: string): boolean;
  // `highlights` are flat [start, end, captureIndex, …] triples, UTF-16 offsets into `text`,
  // sorted by start. Undefined when TypeScript or JavaScript text has a syntax error (an ERROR or
  // MISSING node); HTML and CSS are always analysed.
  analyse(language: Language, text: string): Analysis | undefined;
  // Literal module specifiers or referenced files (R14); undefined for TS/JS with a syntax error.
  imports(language: Language, text: string): ModuleImports | undefined;
};

export type Analysis = {
  highlights: number[];
  entities: ExtractedEntity[];
  contracts: ExtractedContract[];
};

type Grammar = { wasm: string; highlightQueries: string[] };

const javascriptQueries = ["tree-sitter-javascript/queries/highlights.scm"];
const jsxQuery = "tree-sitter-javascript/queries/highlights-jsx.scm";
const typescriptQuery = "tree-sitter-typescript/queries/highlights.scm";

// Grammars by file language.
const grammars: Partial<Record<Language, Grammar>> = {
  javascript: {
    wasm: "tree-sitter-javascript/tree-sitter-javascript.wasm",
    highlightQueries: [...javascriptQueries, jsxQuery],
  },
  typescript: {
    wasm: "tree-sitter-typescript/tree-sitter-typescript.wasm",
    highlightQueries: [...javascriptQueries, typescriptQuery],
  },
  tsx: {
    wasm: "tree-sitter-typescript/tree-sitter-tsx.wasm",
    highlightQueries: [...javascriptQueries, typescriptQuery, jsxQuery],
  },
  html: {
    wasm: "tree-sitter-html/tree-sitter-html.wasm",
    highlightQueries: ["tree-sitter-html/queries/highlights.scm"],
  },
  css: {
    wasm: "tree-sitter-css/tree-sitter-css.wasm",
    highlightQueries: ["tree-sitter-css/queries/highlights.scm"],
  },
};

const pathOf = (specifier: string) => fileURLToPath(import.meta.resolve(specifier));

let loaded: Promise<Parsers> | undefined;

// The WASM files load once per process.
export function loadParsers(): Promise<Parsers> {
  loaded ??= load();
  return loaded;
}

async function load(): Promise<Parsers> {
  await Parser.init({ locateFile: () => pathOf("web-tree-sitter/web-tree-sitter.wasm") });
  const ready = new Map(
    await Promise.all(
      Object.entries(grammars).map(async ([language, grammar]) => {
        const treeSitterLanguage = await TreeSitterLanguage.load(pathOf(grammar.wasm));
        const parser = new Parser();
        parser.setLanguage(treeSitterLanguage);
        const source = grammar.highlightQueries
          .map((query) => readFileSync(pathOf(query), "utf8"))
          .join("\n");
        const highlights = new Query(treeSitterLanguage, source);
        return [language, { parser, highlights }] as const;
      }),
    ),
  );
  const captures = [
    ...new Set([...ready.values()].flatMap(({ highlights }) => highlights.captureNames)),
  ].toSorted(compareUtf8);
  const tolerant = new Set(["html", "css"]);
  const captureIndex = new Map(captures.map((name, position) => [name, position]));
  // Runs `use` on the syntax tree, then frees it. TS/JS text with an error has no result; HTML and
  // CSS highlight whatever the grammar recognised.
  const withTree = <Result>(
    language: string,
    text: string,
    use: (root: Node, grammar: { highlights: Query }) => Result,
  ): Result | undefined => {
    const grammar = ready.get(language);
    const tree = grammar?.parser.parse(text);
    if (grammar === undefined || tree === null || tree === undefined) return undefined;
    try {
      return tree.rootNode.hasError && !tolerant.has(language)
        ? undefined
        : use(tree.rootNode, grammar);
    } finally {
      tree.delete();
    }
  };
  // Equal text is analysed once per run: unchanged sides and renamed files hit these.
  const analyses = new Map<string, Analysis | undefined>();
  const imports = new Map<string, ModuleImports | undefined>();
  return {
    captures,
    hasGrammar: (language) => ready.has(language),
    analyse: (language, text) =>
      cached(analyses, language, text, () =>
        withTree(language, text, (root, grammar) => ({
          highlights: highlightsOf(grammar.highlights, root, text.length).flatMap((found) => [
            found.start,
            found.end,
            captureIndex.get(found.capture) ?? 0,
          ]),
          ...extracted(language, root, text),
        })),
      ),
    imports: (language, text) =>
      cached(imports, language, text, () =>
        language === "html"
          ? { references: htmlImports(text), commonjs: false }
          : language === "css"
            ? { references: cssImports(text), commonjs: false }
            : withTree(language, text, extractImports),
      ),
  };
}

function extracted(language: string, root: Node, text: string) {
  if (language === "html") return analyseHtml(text);
  if (language === "css") return analyseCss(text);
  const entities = extractEntities(root, text);
  const components = new Set(
    entities.filter((entity) => entity.kind === "component").map((entity) => entity.name),
  );
  return { entities, contracts: extractContracts(root, text, components) };
}

function cached<Result>(
  cache: Map<string, Result | undefined>,
  language: string,
  text: string,
  compute: () => Result | undefined,
): Result | undefined {
  const key = `${language}\0${text}`;
  if (!cache.has(key)) cache.set(key, compute());
  return cache.get(key);
}

type Highlight = { start: number; end: number; capture: string };

// The queries list generic patterns before specific ones (`(identifier) @variable` first), so for
// the same range the last pattern wins; a capture overlapping an already kept range is dropped.
function highlightsOf(query: Query, root: Parameters<Query["captures"]>[0], length: number) {
  const byRange = new Map<string, Highlight>();
  for (const { name, node } of query.captures(root)) {
    if (node.endIndex > node.startIndex) {
      byRange.set(`${node.startIndex}:${node.endIndex}`, {
        start: node.startIndex,
        end: node.endIndex,
        capture: name,
      });
    }
  }
  const covered = new Uint8Array(length);
  const kept: Highlight[] = [];
  const candidates = [...byRange.values()].toSorted(
    (first, second) => first.start - second.start || second.end - first.end,
  );
  for (const found of candidates) {
    if (covered.subarray(found.start, found.end).some(Boolean)) continue;
    covered.fill(1, found.start, found.end);
    kept.push(found);
  }
  return kept;
}
