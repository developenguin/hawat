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
