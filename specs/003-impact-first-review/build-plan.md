# 003: Build plan

| Chunk | Delivers | Requirements | Scenarios | Depends on |
|---|---|---|---|---|
| 01-consumers | Consumers in the model | R5 | none; unit and golden tests | — |
| 02-widening | Widened parameters aren't breaking | R9 | contracts.feature, R9 | — |
| 03-intent | Description and risk summary (plain names) at the top | R1, R2, R11 | review-summary.feature, "Untracked breaking change in the summary" | 01 |
| 04-layout | Two columns, contract and file lists, folding, summary links, map tab | R3, R4, R8, R10 | review-layout.feature (not "Code only on request") | 03 |
| 05-detail | Consumers and code on request | R5, R7 | consumers.feature (not the graph or the summary one), "Code only on request" | 04 |
| 06-graph | Small graph and hiding unchanged files; README and screenshots | R6, R12 | change-map.feature, "Graph of the selected item" | 05 |

## Notes per chunk
- 01: `parsing/extract-imports.ts`, `graph/build-graph.ts`, new `graph/consumers.ts`, model types, `schemaVersion` 2, golden files; the map skips `offMap` files (with a test). Run `pnpm test:perf`, plus a second fixture where 100 files import through one index file, checked against 5 MB; over it: stop and ask.
- 03: `github/pull-request.ts` (`body`), `react-markdown` and `remark-gfm` pinned. Add any bundled non-MIT package to `THIRD-PARTY-NOTICES.md`. Size check again.
- 04: "Changed files and neighbours" in `change-map.feature` gains "And opens the full map"; "Large maps start collapsed" opens Files first.
- 05: in `features/drill-down.feature`, "From contract to code", "Neighbour content" and "Removed file opens base" gain an "And opens its code" step; the map still switches to base.
- 06: README limits: files that don't parse, use without an import, imports by workspace package name, "changed" means only that the file changed, not that it was adapted.

## From acceptance
| Chunk | Delivers | Depends on |
|---|---|---|
| 07-readability | Readable text, status icons, a card per file | 06 |
| 08-design | The approved visual design ([interface-viewer.md](interface-viewer.md), "Visual design") | 07 |
