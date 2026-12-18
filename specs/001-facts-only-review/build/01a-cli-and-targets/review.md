# 01a review

Round 1 (11 findings):
- R1 block, fixed: minimum git 2.30.
- R2 fixed: `a..b...c` rejected; test added.
- R3 fixed: tests for exit 3, `--help`, `--version` (`src/cli/run-hawat.test.ts`).
- R4 fixed: not-a-repository classified from stderr.
- R5 accepted: "not available yet" message is temporary; gone by chunk 11 (log).
- R6 fixed: overrides only for git; design records them.
- R7 kept: `standardInput` is used by `cat-file --batch` in 01b.
- R8 fixed: `src/cli/hawat.ts` committed executable.
- R9 accepted: "Not a repository" assumes the temp folder isn't inside a repository.
- R10 accepted: `hawat clean --no-open` ignores the flag.
- R11 accepted: deleted working directory is an edge case outside R24.

Round 2 (7 findings):
- R1 block, fixed: 488 counted lines; hex.json formatting restored; version and no-commits checks moved to 01b.
- R2 block, fixed: trailing spaces kept in the root path; ENOENT with a missing working directory is not "git missing".
- R3 fixed: `a....b` rejected.
- R4 fixed: unit test that other `rev-parse` failures are internal errors.
- R5 fixed: message tests named after their interface-cli situation.
- R6 accepted: running inside `.git` or a bare repository exits 3; outside R24.
- R7 accepted: environment rule is bounded by Constitution 1 and recorded as a logged decision.

Round 3 (4 findings, none blocking):
- R1 accepted: `run` and `resolveCommit` are first called in 01b, which is stacked on this PR; moving them adds churn without changing what merges.
- R2, R3 handled in 01b: git-missing message, design and interface-cli at 2.30.
- R4 noted for chunk 02: cap PR numbers before `Number()`.
