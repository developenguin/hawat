# 19 log

## Determinism (R9, ADR 0011)
- Each command-line review is made twice and must be the same file (`test/cli/run-cli.ts`, CODE-STANDARDS).
- The helper behind the golden-model tests (`test/fixtures/model-helper.ts`) builds each model twice in place and once on a copy of the repository in another folder, with another time zone, an empty home folder and `core.autocrlf` and `core.quotepath` set through the environment.
- Another language reaches Node only when it starts, so `test/cli/determinism.test.ts` runs the program as its own process for it, and first checks that the language and time zone arrive.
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

## Faults from earlier chunks, found by validating the whole feature
- A renamed file that dropped or changed exports had no breaking mark on the map. The keyboard-order test expected the unmarked label; it now expects "Breaking" (interface-change-model: a contract in another file is a removal and an addition).
- Selecting a removed contract in a file that still exists left the map on Head; a new one left it on Base (interface-viewer).
- The performance fixture changed only TypeScript and the lockfile; changes are now spread over every kind of file. Result: 2.3 s, 3.21 MB.
- Stale text fixed: README (code view), risk.md (how the data is embedded), interface-viewer (the two file notes), interface-cli (the Windows skip reason).

## Browser tests
The page draws after unpacking, so `goto` in the browser tests now returns only once it has (`test/viewer/reviews.ts`).

## Decided by the user (2026-12-23)
- A current-work file whose name isn't valid UTF-8 is left out of the review (R17 not met for it). To be improved as a separate spec.
- The design's determinism row is reworded to what the tests do, instead of repeating every command-line test in a varied setting.

## After the user's review of the PR (2026-12-23)
- A review whose data can't be unpacked now says so (asked by the user; interface-viewer). The wording and layout are mine. A file cut off partway still shows a blank page: the viewer's own script comes after the data, so nothing runs.
- Limited to 4 cores (`taskset -c 0-3`): `pnpm test:perf` 2.6 s and 3.22 MB, no process above 0.4 GB; `pnpm check` passes. This limits the number of cores, not their speed.
- The user agreed with the decisions listed in the PR, and chose to keep the performance fixture close to real code.
- The message shows the browser's own error and a line from Thufir Hawat, and no longer names Safari (user, 2026-12-23). Reading the unpacked data through `new Response` turned every reason into "Failed to fetch" (Chromium) or "The operation was aborted" (Firefox), so it is read piece by piece.
- The quote was checked on a reader-highlights page (goodreads.com/notes/43419431-dune), not against the novel.
- R8 no longer promises Safari (user, 2026-12-23). Safari is still wanted: whether it can be tested from Linux is to be a separate spec.
