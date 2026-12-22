# 17b validation

Round 1 (validator, fresh). 27 checks: 23 pass, 3 not proven by reading (the offline test and its scenario, the contract risk table), 1 differs.

| Check | Result |
|---|---|
| Tabs, full-file views, marked lines, neighbour content, lockfile and binary, hash with `tab`, fallback order, resizing with mouse and keys, stacking below 1000 px, tab order | Pass |
| The marked-line bar is "the same as a selected row" | Differed (3 px against 6 px). Fixed (review R2) |
| The design text added in this chunk (tab look and tooltips, band, border strips) is the build's own wording | Open for the user (review R10) |
| Offline test, "large" review not visited | Left: the 160-file map is covered by the other tests; the test visits the reviews that cover every kind of row |
| Lockfile test does not check "+a −r" text or the tooltip text | Left: the "+a −r" text is checked in `lists.spec.ts`; tooltip texts are in the unit tests of `code-tabs.ts` |
| Browser tests were not run by the validator | Run by me: `pnpm check`, 433 unit and 124 browser tests (Chromium and Firefox), green |
