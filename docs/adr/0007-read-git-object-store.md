# 0007: Read the git object store instead of worktrees

Status: accepted

## Context
ADR 0005 chose full-repo worktrees so extraction sees the whole codebase. Worktrees cost disk and time, need cleanup and locking, and checkouts apply line-ending and filter conversions that differ per machine.

## Decision
- Commit snapshots read file lists and bytes from the object store (`git ls-tree`, `git cat-file --batch`).
- Current-work snapshots read the working tree from disk; files whose content git considers unchanged are read from the object store.
- No worktrees.

## Consequences
- Full-repo access stays (ADR 0005), with nothing checked out.
- Concurrent runs cannot collide on checkouts (spec 001 R6).
- Commit snapshots are byte-exact on every machine.
- Tools that need real files on disk cannot run on commit snapshots.
