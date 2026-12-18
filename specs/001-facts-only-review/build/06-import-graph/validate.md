# 06 validation

## Round 1

R13, R14 (TS/JS), R15 (data), R21 (data), the scenario "Alias imports connect files", the model shape, the resolution and alias rules, the graph rules and the determinism risk pass.

Unverified: cost of reading and parsing every TS/JS file of both snapshots (chunk 19); an unreadable working-tree TS/JS file stopping the run (covered by the existing unreadable-file rule, no chunk-06 test).
