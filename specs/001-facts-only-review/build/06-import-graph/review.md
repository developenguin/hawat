# 06 review

## Round 1

| Finding | Result |
|---|---|
| R1 (fix): `include` globs from the repository became backtracking regexes; `a*a*…z` froze `hawat` for seconds to minutes | Fixed: segment-wise matcher with memoised `**` and linear `*`/`?` matching; tests incl. hostile patterns |
| R2 (fix): an exact `paths` pattern lost to a wildcard with an equally long prefix | Fixed: exact patterns are checked first; test; own-property check so `constructor` isn't an alias |
| R3 (fix): `describeNeighbour` duplicated `describeChange`'s kind rules | Fixed: shared `classifySides` |
| R4 (fix): graph tests partial, no golden, no local-mode or base-only neighbour test | Fixed: golden `import-graph.json` (several edges, neighbour–neighbour edge, base-only neighbour, `.js` specifier to `.ts`), working-tree graph test |
| R5: no test that an unparseable nearest config stops the walk | Fixed: test |
| R6: `imports()` assumes JS grammars | Accepted: the CSS test is the tripwire for chunk 10 |
| R7: whole-repository read and parse; caches keyed by full text | Accepted: chunk 19 measures |

Review focus: [src/core/graph/build-graph.ts](../../../../src/core/graph/build-graph.ts) (neighbour and edge filtering), [src/core/graph/tsconfig.ts](../../../../src/core/graph/tsconfig.ts) (config selection, glob matcher), [src/core/graph/resolve-import.ts](../../../../src/core/graph/resolve-import.ts), the new golden model.
