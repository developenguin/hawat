# 05 log

- Chunk 05 was briefly split into 05a and 05b for the 500-line limit; the user raised the limit to 1000 for the startup phase, so it is one chunk and one PR again.
- `pnpm add` fails with `ERR_PNPM_IGNORED_BUILDS` for the grammar packages; `allowBuilds: false` for both in `pnpm-workspace.yaml` makes `pnpm install` pass without running their scripts (verified: exit 0, no prebuilds built). design.md and build-plan are corrected.
- `tree-sitter-typescript` depends on `tree-sitter-javascript` 0.23.1, so pnpm also installs that older, MIT, script-less copy. Runtime dependencies of the grammars: `node-addon-api` and `node-gyp-build`, both MIT with no dependencies; they are never executed.
- `Parsers.captures` is the sorted union of capture names of all composed queries, not only those used by a model: the table is constant for the pinned grammars (the lockfile pins them; the fingerprint covers the table) and `describeChange` can emit capture indexes without a second pass.
- Highlight triples are computed for both sides of every changed supported file; an unparseable side makes both sides plain text (design: Extract).
- `html` and `css` have no grammar yet (chunk 10): they stay supported with no highlights.
- Trees never leave `parsers.ts` and are deleted after use; `Parsers.analyse` returns highlights and entities from the same parse.
- `captureIndex.get(...) ?? 0` can't miss: every capture name comes from the same queries.
- The design's rule (captures in query-match order, first kept wins) made the generic `(identifier) @variable`, the first pattern of the JavaScript query, beat every specific identifier capture (`function`, `constructor`, `constant`, …). Corrected: for the same range the last pattern wins; overlaps with an already kept range are still dropped, in document order. design.md is updated.
- `Unparseable file` stays `@wip`: its second half (shown with a note, without inner structure) is the viewer's (chunk 16); the build plan names only a model-level test for 05a.
- The golden model was regenerated once: highlights and the `captures` table are new.
- A fresh clone's `CI=true pnpm install --frozen-lockfile` exits 0 and builds nothing for the grammars (checked).
- Entities (R16, TS/JS): top-level statements only, `export` and `declare` unwrapped; a statement with one declarator is described by the whole statement (so `const` to `let` or `export` changes count), several declarators by their own text; destructuring gives each bound name the declarator's text.
- Component rule for entities: PascalCase (`^[A-Z][A-Za-z0-9]*$` with a lowercase letter, so `MAX` is not one) and a function (declaration, arrow or function expression, `memo`/`forwardRef` wrappers also nested, `React.memo` too) containing JSX anywhere in it, nested functions included. Exported or not (design).
- `export default Foo` adds no entity; anonymous default declarations and expressions are `default-export:default`; `export default memo(function Row() {})` is an expression, so `default-export`.
- Status `changed` compares the source text of the (merged) entity, line endings already normalised; leading comments outside the statement aren't part of it.
- Parses are cached by language and text for the run, which covers per-blob caching (unchanged sides, renamed files) without depending on object ids.
- PR limit raised to 1000 by the user for the startup phase (hex.json, CODE-STANDARDS, build-plan); chunk 05 is one PR again.
