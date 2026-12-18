# 01a log

- Chunk 01 split into 01a and 01b: 815 lines exceeded `pr.maxAddedLines` (build-plan notes: split, keep scenario assignment).
- Targets of later chunks (PRs, current work, ranges, clean) stop with exit 1 "isn't available in this version of Hawat yet" until built (interface-cli exit codes: user-facing, not internal).
- git runs with `LC_ALL=C` (stable stderr matching, design Resolve) and `GIT_NO_REPLACE_OBJECTS=1` (same SHAs, same content: Constitution 1).
- Problems live in `src/core/problems.ts` so every harness relays identical text (Constitution 9, interface-claude-code step 4).
- Minimum git raised to 2.30: `rev-parse --end-of-options` needs it (user, review R1). The version check, its design and interface-cli edits, and the no-commits check move to 01b to keep 01a within the line limit.
- `specs/*/build/**` excluded from the PR line limit (user). `hex.json` updated.
- "Not in a git repository" only when git's stderr says so; other `rev-parse --show-toplevel` failures are internal errors (review R4).
- git environment overrides apply to git only, not to `gh` (review R6); 01b records them in design Resolve (bounded by Constitution 1 and the design's stderr matching).
- Repository root keeps trailing spaces; a spawn ENOENT counts as a missing command only when the working directory exists (review 2, R2).
