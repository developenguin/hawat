# 04a review

Round 1 (8 findings):
- R1 fixed: special modes are checked before the lockfile name; tests for modes 120000 and 160000 with a lockfile name.
- R2 fixed: jsdiff bounded at 10,000 edits, with a replacement hunk beyond it; design.md records it.
- R3 fixed: `countLines` replaced by `splitLines`, which the fallback uses.
- R4 fixed: no chunk names in source comments.
- R5 fixed: tests for gitlinks and the notes of mode plus line endings.
- R6 fixed: `pairFiles` sorts.
- R7 fixed: convention for empty sides documented in interface-change-model.
- R8 fixed: the unreachable `?? ""` is gone.
