# 01-consumers: log

| Decision | Source |
|---|---|
| `parsers.imports` returns references (specifier, lines, names, passed on) and whether the file is CommonJS | design: Consumers |
| `export { a }` / `export default a` of an import is found by the local name; `export const b = a` isn't followed | design: a name "imported and then exported again"; assigning it to a new name is a new export |
| A file that can't be parsed contributes no imports | design: stated limit |
| Imports that lead nowhere are kept per file, so a consumer of a removed file counts as head | interface-change-model |
| HTML and CSS references are no longer deduplicated, so each has its lines; edges still are | design: lines of the element |

Sizes (`pnpm test:perf`): 100 changed files 3.23 MB (3.22 MB before); 100 consumers through an index file 0.87 MB.

Golden files: `schemaVersion` 2, `consumers` on files and contracts, new fingerprints. Rewriting them also moved `captures`, `contracts`, `neighbours` and `graph`; their content is the same.

Known limits (also for the PR):
- `const x = require("./y"); module.exports = x` and `export const b = a` of an import aren't followed.
- A file that can't be parsed gives no imports, so it is never listed as a consumer. The parser also rejects some valid TypeScript: `export type * from`, `export import x = require()`, `import("./x").Foo<string>`.
- A dynamic `import()` with `.then`, `.catch` or `.finally` counts as the whole module.

Third review not clean; the user chose to fix all and review once more, and asked why findings kept coming: cases were fixed one at a time, two fixes broke other cases, and some tests faked what is read from files. Answer: one walk for files and contracts, and `consumer-combinations.test.ts`, which crosses every export, hand-on and import form using real files (it showed 20 of 98 missed).

| Decision | Source |
|---|---|
| A file without known export names (image, unparsed) is followed as "any name", so an index file can bring in consumers that only take something else from it | spec: better listed than missed (risk.md, first hazard) |

## Fourth review, and a trial of the TypeScript compiler

The fourth review found 1 blocking (unknown `export *` beside a known name), 2 wrong results (`side` for a CommonJS default import; `export = y` with a default import) and unlisted limits. Not fixed: the user asked to investigate reusing an existing tool instead of the own walk.

226 export, hand-on and import combinations: own walk 184; TypeScript 6 compiler trial 198 (misses only `module.exports` chains). TypeScript 7 also works on files held in memory; its port of the trial isn't complete, so no score. Speed on 1,661 files (TS 6, one side): 1.6 s, 400 MB.

## Rebuilt on TypeScript 7 (ADR 0018, approved by the user; a PR over 1,000 lines allowed)

- Statements still come from our parser; TypeScript only says where each name comes from. Bounded by: the user asked for reuse, not a rewrite of the readers.
- `export *` and named re-exports are still followed by us, using TypeScript's answer on which file provides a name: its origins leave the passing files out.
- Old-style (`module.exports`, `export =`) and non-code files are followed whole-file. Bounded by: over-list rather than miss.
- Checks: `pnpm check` 489 tests, 144 browser tests. `pnpm test:perf`: 100 changed files 3.23 MB, 3.3 s (was 2.5 s); 100 consumers through an index 0.87 MB, 0.5 s.
- Known limits: a file our parser rejects has no imports of its own; `const x = require(); module.exports = {x}` is not followed.

## Fifth review (first of the rebuild)

- Fixed: consumers behind a modern hand-on followed by an old-style one (block, also found by the validator); namespaces passed round in a circle; tests for the side and line rules, the circle guard and default hand-on; ADR 0013 and PROJECT.md; TypeScript not started without TS or JS files.
- Limits to list: JSDoc imports; no TypeScript binary for a platform means no review of TS or JS repositories; a very large index file imported whole by many files is slow (400 `export *` lines, 200 importers: 5 s a side).
- Combinations: 587, all pass.

## Sixth review (rebuild, round 2): nothing blocking

- Fixed: names written as strings lost behind `export *`; a file still imported by a bare `import` marked old; missing tests (links of off-map files, walking a file both ways, `require()` inside a function, line order).
- Listed as limits in design.md: over-listing past old-style files; `import defer`; platforms without a TypeScript binary.
- For the user: spec scenario "another name from the same module is not listed" does not hold for old-style files; the spec is not edited.
- One `pnpm check` run by the reviewer failed once in `test/cli/pull-requests.test.ts` ("review page hasn't been built yet"), likely the validator rebuilding `dist/` at the same time; three reruns passed.
