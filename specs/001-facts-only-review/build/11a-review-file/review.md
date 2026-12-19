# 11a review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): the opener waited for the browser through `runCommand`'s pipes | Fixed: `launchDetached` starts it with no pipes and waits at most 3 s; unit-tested with a background child |
| R2 (block): `@wip` removed from "Short SHAs and branch names" without proving the header | Fixed: `@wip` restored; model half stays tested, header in chunk 12 |
| R3: "Two reviews at once" baselines ran together; no PR case | Fixed: sequential baselines; PRs 42 and 43 fetched together compared with each run alone in a fresh clone |
| R4: HEAD, index, working tree unasserted in "PR commits not yet local" | Fixed: HEAD, staged files, status and stash compared before and after |
| R5: `<\!--` breaks regex literals with the u flag | Fixed: `\x3C!--`, tested by running the escaped source |
| R6: exclude removal drops a trailing newline in two edge cases | Fixed for both: an added newline goes only with a last entry; tests |
| R7: Windows path with `&` or `^` | Accepted: logged |

Review focus: [src/store/launch.ts](../../../../src/store/launch.ts), [src/store/exclude.ts](../../../../src/store/exclude.ts), [src/store/clean.ts](../../../../src/store/clean.ts) (deletes `.hawat/` in every worktree), [src/core/render/render.ts](../../../../src/core/render/render.ts), `prepare` script and Vitest global setup, `design.md` Render amendment.

This round covered chunk 11 before it was split; findings on the opener (R1, R7 of the review) belong to chunk 11b.
