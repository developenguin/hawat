# 01b review

Round 1 (5 findings):
- R1 fixed: unit test for the smallest of several merge-bases.
- R2 fixed: fixture builder starts on the first commit's branch and rejects `from` for an existing branch.
- R3 fixed: `addBareOrigin`; the shallow test clones from it.
- R4 fixed: CLI test for a successful range run.
- R5 deferred to chunk 04 (log).
- Focus noted: a shallow clone deeper than 1 can make merge-base return a grafted commit; no test yet. Recorded as a risk for chunk 02.

Round 2 (4 findings):
- R1 fixed: gitlink filtering and symlink/submodule text recorded in build-plan note 04.
- R2 fixed: depth-2 shallow test recorded in build-plan note 02.
- R3 accepted: `ls-tree -r` already returns UTF-8 byte order, so the re-sort can't be told apart through git; `sorting.test.ts` proves the comparator.
- R4 accepted: `readObjects` is wired in chunk 04.

Rebuilt on 01a round 2: git version and no-commits checks, their tests, and the design and interface-cli edits for git 2.30 moved here.

Round 3 (5 findings, none blocking):
- R1 resolved: user approved moving symlink and submodule text (chunk 04) and the deeper-shallow control (chunk 02).
- R2 fixed: commits without a branch go on the first commit's branch.
- R3 accepted: `readObjects` is design CommitSnapshot, wired in chunk 04.
- R4 fixed: fixture git commands drop inherited `GIT_` variables.
- R5 fixed: commits regrouped.
