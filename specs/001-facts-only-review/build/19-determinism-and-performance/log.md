# 19 log (in progress)

Started before a shutdown; only the first piece is built.

## Done
- `test/cli/determinism.test.ts`: the CLI runs on the same history and the review file must be byte-identical when the time zone and language change, when the work is done in a clone in another folder, when line-ending conversion is on in the clone, when the home folder is empty, and when the files were written in the opposite order. Environment variables are changed in the test's own process and restored afterwards.

## Left to do (build-plan row 19)
- More variation from the design's list: a different `git` configuration beyond the empty home folder, other fixture shapes (rename, symlink, submodule, a lockfile, a file that doesn't parse), and the working-tree (local) review, which is not covered by R9.
- Viewer bundle reproducibility: build the bundle twice in different folders and compare bytes (risk.md).
- `pnpm test:perf`: the generated 2,000-file repository (fixed seed; 1,300 `.ts`/`.tsx`, 200 `.js`, 150 `.css`, 50 `.html`, 300 other; ~120 lines each; 3 imports per TS/JS file; 100 changed: 60 changed, 20 new, 10 removed, 10 renamed, at least one lockfile). Assert the review is written within 30 seconds and is at most 5 MB. A separate script, not in `checks.full`.
- Remove `@wip` from nothing yet: "Two machines, same review" and "100-file change" are `@acceptance` and stay `@wip` until the user confirms them.
