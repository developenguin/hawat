# 002: Build plan

| Chunk | Delivers | Requirements | Scenarios | Depends on |
|---|---|---|---|---|
| 01-coded-names | Files with unreadable names appear in all reviews | R1–R5 | all in `features/file-names.feature` | — |

## Notes per chunk
New `src/core/git/file-names.ts` with its unit test, the files in the design's edge table, integration tests and the golden model. Replace the README's known-limit line about such names with the newline and `"` limit. Note the exception for paths in `specs/001-facts-only-review/interface-change-model.md`. Also `src/store/open-browser.test.ts` fakes `FileSystem`.
