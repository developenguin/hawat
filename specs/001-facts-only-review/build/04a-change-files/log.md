# 04a log

- Chunk 04 split into 04a (files) and 04b (model): 864 added lines exceeded `pr.maxAddedLines`. Dependants of 04 (03, 05, 11) now depend on 04b (build-plan).
- `diff` 9.0.0 added as the design lists it: BSD-3-Clause, no runtime dependencies, MIT-compatible (design: New dependencies).
- A file with a supported extension is kind `supported` with its language and an empty `entities` list until chunk 05; a parse failure becomes kind `other` with `parseError` there (interface-change-model).
- A symlink or submodule on either side makes the file `other`, whatever its name (design Snapshots: "other files").
- Binary wins over lockfile (design Changes); lockfiles keep line counts from the same jsdiff hunks, then drop them.
- Renamed files carry both sides' text, identical: `base` is absent only for new, lockfile and binary files (interface-change-model).
- An unnamed extension rule: a basename starting with a dot and having no other dot (`.ts`) has no extension, like `path.extname`.
- Symlinks and submodules are checked before the lockfile name, so a symlink called `yarn.lock` is an other file with its link target as text (design Snapshots; review R1).
- jsdiff is bounded at 10,000 edits per file, because its cost grows with the square of the edits (20,000 rewritten lines took 42 s, R25 allows 30 s per review). Past the limit, a file shows as removed in full and added in full; for a lockfile the counts are its full line counts. Written into design.md.
- `pairFiles` sorts its result by head path, else base path, so no caller can forget (review R6). A side without lines has start 1 and 0 lines, jsdiff's convention, also in the replacement hunk; written into interface-change-model.
- `ChangeModel`, `Target` and `Revision` types moved to 04b, which builds them (validator).
