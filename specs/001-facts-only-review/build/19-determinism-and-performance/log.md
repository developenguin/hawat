# 19 log

## Determinism (R9, ADR 0011)
- The design asks for every integration case to run again in a varied environment. The shared helper behind the golden-model tests (`test/fixtures/model-helper.ts`) now builds each model twice in place and once on a copy of the repository in another folder, with another time zone and language, an empty home folder and `core.autocrlf` and `core.quotepath` set through the environment. Not every command-line test is repeated: they call the whole program and would triple in time.
- Reversed file creation order can't be done on a copy, so `test/cli/determinism.test.ts` covers it, together with the other variations, on the review file itself.
- Bundle: `test/setup/bundle.test.ts` builds the viewer in two folders and compares bytes (risk.md).
- **Found and fixed:** with `NODE_ENV` set to `test` or `development`, the viewer build was 11 KB larger and held the folder it was built in, so two installs could give different review files. `scripts/prepare-viewer.ts` now sets `production` for the build.

## Performance (R25)
- `pnpm test:perf` (`test/perf/`): generates the design's repository with a fixed seed, runs the program once, and checks 30 seconds and 5 MB. Not part of `pnpm check`.
- The design gives no line content; the fixture puts most lines inside a few exported functions, as real code does.
- On this machine (16 cores, not the 4-core laptop of R25): 2.4 s.

## File size
- The first run gave 11.66 MB against the design's 5 MB: the change's 100 files import or are imported by 534 unchanged files, whose full content the file holds (highlighting positions 6.4 MB, source text 4.0 MB).
- **Decided by the user (2026-12-23):** compress the data, with Node's gzip and no new dependency; compressed bytes may differ between machines as long as the review is the same (ADR 0014). R9 and the "Two machines" scenario are reworded to match.
- After: 3.68 MB. The file draws after about 0.2 s in Chromium and Firefox.
- The viewer now draws once the data is unpacked, so the tab-order test waits for the page before pressing Tab.
- The test that a lockfile's content is not in the review unpacks the data before searching it; searching the file's text would have passed whatever it held.

## Scenarios
"Two machines, same review" and "100-file change" are `@acceptance`: they stay `@wip` until the user confirms them.

## Slow test
"A file with too many edits" (`describe-change.test.ts`) takes 4.5 s on its own, also before this chunk, against Vitest's 5 s default, and timed out once in a full run. It has its own 30 s limit now; what it checks is unchanged.
