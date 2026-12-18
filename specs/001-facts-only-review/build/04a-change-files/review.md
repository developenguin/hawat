# 04a review

Round 1 (8 findings):
- R1 fixed: special modes are checked before the lockfile name; tests for modes 120000 and 160000 with a lockfile name.
- R2 fixed: jsdiff bounded at 10,000 edits, with a replacement hunk beyond it; design.md records it.
- R3 fixed: `countLines` replaced by `splitLines`, which the fallback uses.
- R4 fixed: no chunk names in source comments.
- R5 fixed: tests for gitlinks, and for a mode change with line endings (round 1 trimmed that test to stay under 500 lines; round 2 restored it).
- R6 fixed: `pairFiles` sorts.
- R7 fixed: convention for empty sides documented in interface-change-model.
- R8 fixed: the unreachable `?? ""` is gone.

Round 2 (6 findings):
- R1 fixed: the edit-limit test now fails without `maxEditLength` (a shared first line is context when diffed, removed and added when not).
- R2 fixed: a pairing test fails without the sort.
- R3 fixed: notes order test (mode plus line endings).
- R4 fixed: an empty side starts at 1 in the replacement hunk too, so the model has one convention; the exception is gone from design.md and interface-change-model.
- R5 accepted: each bounded diff still takes seconds (2 to 4 s measured); chunk 19's performance run decides whether a time limit is needed.
- R6 fixed: comment wrapped. `pairFiles` needs path-sorted inputs; the working-tree snapshot (chunk 03) must sort too, as `listCommitFiles` does.
