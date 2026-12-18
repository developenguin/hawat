# 03a review

## Round 1

| Finding | Result |
|---|---|
| R1: no test for the upstream remote | Fixed: test "uses the upstream remote of the current branch" (origin has no HEAD, upstream does) |
| R2: detached HEAD stopped with "default branch unknown" | Fixed: branch is read first; test added; decision logged |
| R3: `<remote>/HEAD` pointing at a missing branch untested | Fixed: test added |
| R4: second `symbolic-ref HEAD` call | Accepted: one cheap git call, keeps the modules independent |

Review focus: [src/core/target/resolve-current-work.ts](../../../../src/core/target/resolve-current-work.ts), order of the checks.
