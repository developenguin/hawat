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
- `extractImports` also returns, per specifier: the imported names, `*`, or re-exported names (`name as alias`), and the statement's lines. A name imported and then exported again counts as a re-export.
- `default` import → name `default`. `import * as`, `require()`, `import()` and `import x = require()` → `*`. A side-effect import names nothing.
- Consumers of a contract `(path, name)`: files importing that name or `*` from `path`, following re-exports (renames included, cycles cut). Per name: a file that only passes the name on with `export … from` is not listed for it, whatever else it holds; its importers are. A file that imports a name and exports it again is listed, and so are its importers.
- A default import of a file that assigns `module.exports` or `exports.x` counts as `*`; `module.exports = require(…)` counts as `export *` that also passes on `default`.
- Importers of a namespace passed on (`export * as ns`, or `import * as ns` then `export { ns }`) are consumers of every name behind it.
- `export *` follows JavaScript: it passes on no `default`, and a name the file declares itself wins.
- The consumers of an `export *` contract are those of the file containing that line.
- A type written as `import("./x").Name` counts as that name.
- For HTML and CSS importers the lines are those of the element or `@import` rule.
- Consumers of a file: its direct importers that aren't pure re-exports, plus the consumers of its exported names.
- Base and head are both searched and merged, so an importer of a removed name is found. A renamed consumer is listed once, under its new path.
- A consumer is marked "changed" when its file is changed, for whatever reason; otherwise "not changed".
- Tracked for TypeScript and JavaScript contracts. Endpoints, routes, HTML and CSS contracts have no consumer list ("not tracked"). A file item of any kind lists its direct importers.
- Consumers that aren't neighbours (behind a re-export) are added with `offMap: true`: their code can be shown, the full map leaves them out (ADR 0016).
- A file that can't be parsed has no import names; this is a stated limit.

### "Uses" in the small graph
The files that the item's file imports. For a contract this is its file's imports, labelled "Its file imports": Hawat does not know which of them the one item uses.

### Widening (R9)
For parameters of exported functions, class methods and constructors only: not breaking when every top-level union member of the old type, compared as text, is in the new type. Everything else keeps spec 001's rules.

### Intent
`gh pr view` also returns `body`; the target carries it as `description`, so it is part of the fingerprint. Rendered by `react-markdown` with `remark-gfm`: raw HTML shows as the text it is (comments removed), images become their alt text, `http`, `https` and `mailto` links open in a new tab, and other links show as text followed by the address.

## Decisions
| Decision | Chosen | Alternatives | ADR |
|---|---|---|---|
| Who consumes an item | Imported names from import statements | Type-checker (slow, needs installed dependencies); any importer of the file (too many) | 0016 |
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
