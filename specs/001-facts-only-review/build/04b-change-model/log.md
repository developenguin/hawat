# 04b log

- The model has `neighbours`, `graph`, `contracts` and `captures` as empty values and each file `entities: []` from the start, so its JSON shape is already the one in interface-change-model; chunks 05 to 10 fill them (interface-change-model: Shape).
- `buildHash` hashes every file under `src/` and `dist/viewer/`, test files included, as the design says (design: Model and fingerprint). Tests inject a fixed build hash and version so golden files don't change with every source edit.
- Progress adds `Comparing <n> changed files …` after `Reading …` (interface-cli: Output example).
- A submodule's id never goes to `cat-file`; its text is `Subproject commit <sha>` (design Snapshots).
- Non-UTF-8 path bytes (build-plan note 04): `ls-tree -z` paths are decoded as UTF-8 with replacement characters. Two distinct invalid paths could collide; git itself rarely holds such paths and no requirement covers them, so Hawat doesn't stop on them.
- Golden models live in `test/golden/`; `HAWAT_UPDATE_GOLDEN=1` rewrites them (CODE-STANDARDS: golden files change only with an explanation in the PR).
- Fingerprint covers the whole model without the fingerprint field, including `hawatVersion` and `buildHash` (design Model and fingerprint).
- A missing golden file fails the test; only `HAWAT_UPDATE_GOLDEN=1` writes it (review R1). The golden gained a symlink: its head SHA and fingerprint changed with it.
- The `Target`, `Revision` and `ChangeModel` types live here, with 04a keeping the file types (04a validation).
- `buildHash` still covers every file under `src/` as the design says, so untracked editor files there change it (review R5, accepted: it is the design's wording).
