# 16b validate

Two rounds. Round 2 found everything in scope passing.

- R20, R22, R23 (display): proven by Playwright tests (Chromium and Firefox) and unit tests.
- "Unparseable file": note, text diff, no highlights, no entity rows, the rest of the review present.
- "Statuses never rely on colour alone" (diff, and its other parts): the map in both states, rows, breaking items, diff lines. The palette rules are tested since chunk 12.

Not covered: tabs, map selection, URL hash and neighbour content (chunk 17); how a very large diff performs (not timed); the look (the user's visual check).
