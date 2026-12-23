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
