# 0005: Git SHAs as input, full-repo checkout

Status: accepted; checkout part superseded by 0007

## Context

Reviewers start from GitHub PRs, but repos live on many hosts. Understanding a change may need code outside the diff.

## Decision

- The core input is exact base/head SHA pairs, one per change in a set.
- GitHub PR numbers and URLs resolve to SHAs through `gh` as a convenience.
- Extraction runs on full-repo worktrees of base and head, not on the diff alone.

## Consequences

- Works with any git host through refs; PR metadata only on GitHub for now.
- Extraction can follow dependencies and callers outside the changed files.
- Worktrees cost disk and time on large repos.
