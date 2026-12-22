# 11b review

Reviewed together with chunk 11a before the split (see `../11a-review-file/review.md`: R1 the opener waited for the browser, fixed; R7 Windows path quoting, accepted), then again on its own.

## Round 2

| Finding | Result |
|---|---|
| R1: the CLI tests read the host's `/.dockerenv`, so they fail in a container | Fixed: the harness stubs it; `container` option |
| R2: the log said the PR scenarios use the fake gh; the tests use a range | Fixed: log says so |
| R3: dead `command ?? "open"` fallback | Fixed: opener and arguments are a typed pair |
| R4: an opener still running after 3 s counts as opened | Accepted: deliberate, in the log and now in `design.md` |
| R5: launcher tests need POSIX `sh` and a wall-clock bound | Fixed: skipped on Windows, bound loosened to 4 s |

Review focus: [src/store/launch.ts](../../../../src/store/launch.ts) (detached spawn, 3 s grace), [src/store/open-browser.ts](../../../../src/store/open-browser.ts), `design.md` Opening paragraph, `@wip` removed from two scenarios.
