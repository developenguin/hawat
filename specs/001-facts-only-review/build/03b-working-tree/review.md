# 03b review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): bytes keyed by git id; files with equal ids but different disk bytes overwrote each other in completion order | Fixed: `Snapshot.readBytes` keys bytes by entry; test "equal git ids with different bytes keep their own content" |
| R2 (block): a file in the index but missing on disk (skip-worktree) crashed with exit 3 | Fixed: it keeps its index blob; test added |
| R3: untracked nested repository named `x.ts/` classed as a source file | Fixed: it takes the submodule mode, so it is an other file; test added |
| R4: `hash-object` returning fewer ids than paths gave empty ids | Fixed: throws |

Not verified by the reviewer: git-lfs clean filters run by `hash-object` (R5), hashing time on large trees (R25), unbounded concurrent reads, `core.symlinks=false`, `working-tree-encoding`.

Review focus: [src/core/snapshot/working-tree-snapshot.ts](../../../../src/core/snapshot/working-tree-snapshot.ts), how bytes are attributed per entry, and entries missing on disk.
