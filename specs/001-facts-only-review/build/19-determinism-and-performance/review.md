# 19 review

## Round 1
| # | Severity | Finding | Outcome |
|---|---|---|---|
| R1 | block | Changing the language in a running Node did nothing | Fixed: the program runs as its own process |
| R2 | fix | The reference run overlapped the first variation | Fixed: made before any variation, synchronously |
| R3, R4 | fix | Browser checks could run before the page drew | Fixed: `goto` waits for the page |
| R5 | fix | The design promises the varied run for every integration case | Design row reworded to what is built (user, 2026-12-23) |
| R6 | fix | risk.md described the old embedding | Fixed |
| R7 | fix | A temporary folder stayed behind | Fixed |
| R8 | fix | The performance test hid error output | Fixed |
| R9 | note | A page that can't unpack stays blank | Not changed: a message would be new design |

## Round 2
| # | Severity | Finding | Outcome |
|---|---|---|---|
| R1 | note | ADR 0014 gave the file size from before the fixture changed | Fixed |
| R2 | note | A page that can't unpack stays blank (round 1's R9) | Not changed; in the PR |

R1 to R8 of round 1 are closed.

## Round 3 (the message for a review that can't be opened)
| # | Severity | Finding | Outcome |
|---|---|---|---|
| R1 | fix | interface-viewer promised the message for a cut-off file too | Fixed: the exception is named |
| R2 | note | An error while drawing, after unpacking, still leaves a blank page | Not changed: only unpacking was asked; current browsers (R8) are not affected |
| R3 | note | Rounds 1 and 2 record the blank page as not changed | Changed since, on the user's request |

## Round 4 (the browser's error and the Hawat line)
| # | Severity | Finding | Outcome |
|---|---|---|---|
| R1 | fix | No test checked the "may be damaged" sentence | Fixed: the whole page's text is checked in all three cases |
| R2 | note | R8 still names Safari, the message doesn't | R8 now names Chrome and Firefox (user, 2026-12-23) |
| R3 | note | Font list without `ui-monospace` | Fixed |
