# 05a log

- Chunk 05 split into 05a (parser, highlights, parse errors) and 05b (entities): both together exceed 500 lines. 06 depends on 05a, 07 and 10 on 05b.
- `pnpm add` fails with `ERR_PNPM_IGNORED_BUILDS` for the grammar packages; `allowBuilds: false` for both in `pnpm-workspace.yaml` makes `pnpm install` pass without running their scripts (verified: exit 0, no prebuilds built). design.md and build-plan are corrected.
- `tree-sitter-typescript` depends on `tree-sitter-javascript` 0.23.1, so pnpm also installs that older, MIT, script-less copy. Runtime dependencies of the grammars: `node-addon-api` and `node-gyp-build`, both MIT with no dependencies; they are never executed.
- `Parsers.captures` is the sorted union of capture names of all composed queries, not only those used by a model: the table is constant per Hawat build (already in `buildHash`) and `describeChange` can emit capture indexes without a second pass.
- Highlight triples are computed for both sides of every changed supported file; an unparseable side makes both sides plain text (design: Extract).
- `html` and `css` have no grammar yet (chunk 10): they stay supported with no highlights.
- Trees never leave `parsers.ts` and are deleted after use; 05b widens `Parsers` to return entities in the same parse.
- Extraction results aren't cached per blob id yet: only changed files are parsed, and a renamed file is parsed twice; 05b decides when entity extraction makes it worth it.
- `captureIndex.get(...) ?? 0` can't miss: every capture name comes from the same queries.
