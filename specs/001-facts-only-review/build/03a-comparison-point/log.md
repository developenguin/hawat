# 03a log

- Chunk 03 split into 03a (comparison point) and 03b (working-tree snapshot and local review): 03b alone is about 450 lines (build-plan, pr.maxAddedLines). 11 depends on 03b.
- 03a is stacked on 04b only to keep the build-plan edits in order; it needs nothing from 04.
- Branch name for the comparison point is read from `<remote>/HEAD` with `git symbolic-ref`; a missing or unresolvable base branch is "default branch unknown" (design Resolve: No target). The remote is `defaultRemote`: upstream remote, else `origin`.
- Detached HEAD uses `HEAD`, like being on the base branch (design Resolve: No target).
- The CLI resolves the comparison point and then still stops with "isn't available yet" until 03b.
