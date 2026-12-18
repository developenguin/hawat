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
