# 06 log

- Every TS/JS file of both snapshots is read and parsed for imports (R13 needs imports into changed files from unchanged ones). Equal text parses once per run (imports and analyses are cached separately, so a changed file is parsed twice). Cost on large repositories is chunk 19's to measure.
- Config discovery: every `tsconfig*.json` and `jsconfig*.json` in the snapshot is read, plus, transitively, whatever those `extends` (relative only, `.json` added when missing) or `references` (a folder means its `tsconfig.json`). The design names `tsconfig.json` and `jsconfig.json` for the nearest-config walk; other names only enter through `extends` and `references`.
- `extends` passes down only `baseUrl` and `paths`, later parents and the config itself overriding. `files`, `include` and `references` are the config's own (design lists none as inherited).
- `baseUrl` is also tried for bare specifiers after `paths` fail, as TypeScript does; the design says "`paths` and `baseUrl`".
- A config that doesn't parse as a JSON object is "no config": the walk stops there, no aliases, no fallback to a parent config (design: "contributes no aliases").
- `include` matching: patterns relative to the config's folder; `*` within a folder, `**` across folders, `?` one character; a pattern also covers everything below the folder it names. `exclude` is ignored (the design doesn't use it).
- `.js`, `.mjs` and `.cjs` specifiers also try `.ts` and `.tsx` right after the exact path.
- Neighbours are unchanged files with an edge to or from a changed file in either graph; edges between two neighbours are kept (design: both ends changed or neighbours). A neighbour is described like a changed file's head side: binary and lockfile neighbours carry no content, symlinks and submodules are other files.
- Edges from an unparseable file don't exist; edges into it stay (design).
- `import x = require("y")` counts; template-literal and computed specifiers don't.
- A file that imports itself gets no edge.
- Reading every TS/JS file of a working tree means an unreadable one stops the run with "can't read" (design: unreadable files stop the run).
- The nearest config walk and the include matcher read repository content: patterns are matched without regular expressions so a hostile `include` cannot hang the run (review R1).
