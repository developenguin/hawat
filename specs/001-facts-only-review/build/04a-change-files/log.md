# 04a log

- Chunk 04 split into 04a (files) and 04b (model): 864 added lines exceeded `pr.maxAddedLines`. Dependants of 04 (03, 05, 11) now depend on 04b (build-plan).
- `diff` 9.0.0 added as the design lists it: BSD-3-Clause, no runtime dependencies, MIT-compatible (design: New dependencies).
- A file with a supported extension is kind `supported` with its language and an empty `entities` list until chunk 05; a parse failure becomes kind `other` with `parseError` there (interface-change-model).
- A symlink or submodule on either side makes the file `other`, whatever its name (design Snapshots: "other files").
- Binary wins over lockfile (design Changes); lockfiles keep line counts from the same jsdiff hunks, then drop them.
- Renamed files carry both sides' text, identical: `base` is absent only for new, lockfile and binary files (interface-change-model).
- An unnamed extension rule: a basename starting with a dot and having no other dot (`.ts`) has no extension, like `path.extname`.
