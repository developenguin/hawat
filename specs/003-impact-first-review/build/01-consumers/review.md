# 01-consumers: review

Round 1 (reviewer): 2 blocking, 5 to fix, 2 notes.

| Id | Finding | Outcome |
|---|---|---|
| R1 | Consumers behind stacked `export *` files missed | Fixed |
| R2 | `side`/`lines` wrong when a statement keeps other names | Fixed |
| R3 | CommonJS default passed on | Fixed |
| R4 | No test that the map skips `offMap` | Added |
| R5 | `lines` unsorted and repeated | Fixed |
| R6 | `import().Name` only seen in some type positions | Fixed |
| R7 | "user" where "consumer" is meant | Fixed |
| R8 | Quadratic importer index | Fixed |
| R9 | `module.exports = x` limit unlogged | In log |

Round 2: 3 blocking (consumers missed behind `module.exports = require()` and behind index files for files without known exports; a test that hid the first), 3 to fix (`import = require` passed on; `*` against a name in `side`; rename and line tests), 2 notes. All fixed.

Round 3: 1 blocking (R1: that direct importer), 6 to fix (wrong line after `* as` to another name; unnamed files behind `export *`; missing tests for loops, `export *` contracts and several statements; `export = x`), 1 note (line range in a class field).

All round 3 findings fixed, including `export = x` and the class field lines. Round 4 follows.
