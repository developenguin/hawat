# 02b review

Round 1 (6 findings):
- R1 block, fixed: `CommitNotOnRemoteError` during a PR fetch becomes a user-fixable fetch failure; test added.
- R2 block, fixed: design.md, interface-cli.md and build-plan describe auth-status offline handling, configured-URL remote match, `mergeCommit`, closed-PR range and the injected fake `gh`.
- R3 fixed: PR number must be a positive integer; base and head must be 40-hex SHAs.
- R4 fixed: tests for closed PR, not found without repository, unreachable from `gh pr view`, other failure (exit 3), several matching remotes. Not added: a remote matched only through get-url (the configured-URL path covers the shared normalising).
- R5 fixed: log explains the number cap; the change lives in this chunk.
- R6 accepted: the duplication is a few lines; merging the helpers hides the different fallbacks.

Round 2 (6 findings):
- R1 fixed: "PR not open" suggests the full-SHA `<base>...<head>` range for merged and closed PRs; `mergeCommit` dropped.
- R2 fixed: fetch failures name the missing side's commit; test with a missing base.
- R3 fixed: a non-github.com PR URL is an internal error.
- R4 partly fixed: missing-base test added. Upstream-preference test not added: same code path as origin preference, covered by `preferredRemote`.
- R5 fixed by R1 (field removed).
- R6 accepted (round 1).
