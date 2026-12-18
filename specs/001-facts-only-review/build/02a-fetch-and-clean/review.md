# 02a review

Round 1 (7 findings):
- R1 block, fixed: `not our ref` checked first; denied matches `error: 403`; test uses a SHA containing 403.
- R2 block, fixed: design and interface-cli describe the classification.
- R3 fixed: PR number cap moved to 02b.
- R4 fixed: PR types and `findCommonCommit` export moved to 02b.
- R5 fixed: uppercase full SHAs fetched.
- R6 accepted: a hostile remote name needs control of `.git/config`, which already runs code through git.
- R7 accepted: the fetch argument test proves `--refmap=`.

Round 2 (4 notes, none blocking):
- R1 accepted: git leaves an empty `.git/refs/hawat/` after deletes; git ignores it. Chunk 11's restore check compares refs, not directories.
- R2 fixed: design names the `update-ref --stdin` transaction. A lock held by a concurrent run fails clean with exit 3; rerunning clean succeeds.
- R3 fixed: test cleanup and a three-part sentence case.
- R4 fixed: the failure message skips `warning:` lines.
