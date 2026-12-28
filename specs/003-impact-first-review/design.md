---
status: approved
---
# 003: Design

## Approach

```
import statements (names) ──┐
import graph (base + head) ─┼─> consumers per contract and file ─> model ─> viewer
PR title + body (gh) ───────┘
```

The core computes every fact; the viewer only orders, folds and draws. Layout: [mockups/layouts.html](mockups/layouts.html), "Chosen · top + A".

### Consumers
TypeScript 7 says where each imported name comes from (ADR 0018). `extractImports` says which statements import what.

- Each side gets one TypeScript program over its TS and JS files, held in memory. Hawat's own path resolution is plugged in, so both agree on which file an import means.
- `default` import → name `default`. `import * as`, `require()`, `import()` and `import x = require()` → every name. A side-effect import names nothing.
- A consumer of `(file, name)` imports that name, however it was handed on: re-export, rename, `export *`, namespace.
- Importing anything from a file whose names can't be traced counts as the whole file: images, stylesheets, CommonJS and `export =` files. A name TypeScript can't find elsewhere (from a package behind `export *`) counts for the file, not for its other contracts.
- Past a CommonJS or `export =` file, or a non-code file, names aren't traced: whoever imports a file that hands it on consumes it whole.
- A file that only passes a name on with `export … from` is not listed for it. A file that imports a name and exports it again is listed, and so are its importers.
- The consumers of an `export *` contract are those of the file containing that line.
- For HTML and CSS importers the lines are those of the element or `@import` rule.
- Consumers of a file: its direct importers that aren't pure re-exports, plus whoever imports one of its names through another file.
- Base and head are both searched and merged, so an importer of a removed name is found. Its side is `base` only when the head no longer imports the name from that specifier. A renamed consumer is listed once, under its new path.
- A consumer is marked "changed" when its file is changed, for whatever reason; otherwise "not changed".
- Tracked for TypeScript and JavaScript contracts. Endpoints, routes, HTML and CSS contracts have no consumer list ("not tracked"). A file item of any kind lists its direct importers.
- Consumers that aren't neighbours (behind a re-export) are added with `offMap: true`: their code can be shown, the full map leaves them out (ADR 0018).
- Limits: a file our parser rejects (`export type * from`, `import("./x").Name[]`) has no imports of its own; CommonJS files that pass on a `require()` through a variable are not followed; imports written in JavaScript comments (`/** @import */`) and `import defer` are not seen.
- Listed too often: past an old-style file the name handed on isn't checked, and a file that assigns `exports.x` anywhere, a parameter called `exports` included, counts as old-style.
- A platform TypeScript ships no binary for gets no review of a repository with TS or JS files. A very large index file that many files import whole is slow (400 lines, 200 importers: 5 s a side).

### "Uses" in the small graph
The files that the item's file imports. For a contract this is its file's imports, labelled "Its file imports": Hawat does not know which of them the one item uses.

### Widening (R9)
For parameters of exported functions, class methods and constructors only: not breaking when every top-level union member of the old type, compared as text, is in the new type. Everything else keeps spec 001's rules.

### Intent
`gh pr view` also returns `body`; the target carries it as `description`, so it is part of the fingerprint. Rendered by `react-markdown` with `remark-gfm`: raw HTML shows as the text it is (comments removed), images become their alt text, `http`, `https` and `mailto` links open in a new tab, and other links show as text followed by the address.

## Decisions
| Decision | Chosen | Alternatives | ADR |
|---|---|---|---|
| Who consumes an item | TypeScript resolves the imported names (ADR 0018) | Own walk over re-exports (failed four reviews); any importer of the file (too many) | 0018 |
| Description rendering | `react-markdown` 10.1.0, `remark-gfm` 4.0.1 | Plain text; `marked` plus a sanitiser | 0017 |
| Layout | Full-width top block, two columns under it | Three panes; one column | — |
| Full map | Tab over both columns | Right column only | — |

## Interfaces
- [interface-viewer.md](interface-viewer.md)
- [interface-change-model.md](interface-change-model.md)

## Data and migrations
Model `schemaVersion` 2. No migration: each review file carries its own viewer. Golden files are regenerated.

## Testing
| Requirements | Level |
|---|---|
| R5, R9 | Unit (import names, re-export walk, widening) and golden model |
| R11 | Golden model, fingerprint unit test |
| R1–R8, R10, R12 | Playwright on a generated review; ordering and folding as unit tests |
