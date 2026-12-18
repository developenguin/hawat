# 05a review

## Round 1

| Finding | Result |
|---|---|
| R1 (fix): the generic `(identifier) @variable` beat every specific identifier capture, so `function`, `constructor`, `constant` … never appeared | Fixed: for the same range the last pattern wins; design.md corrected; golden regenerated; test "a specific pattern beats the generic identifier capture" |
| R2: the "both sides" test asserted only base | Fixed: asserts head too |
| R3: an outer capture (template string) hides inner ones | Accepted: the design drops overlaps |
| R4: `candidate` repeats part of the kind decision | Accepted: the parse must run before the kind is known |
| R5: a rejected load stays cached | Accepted: one-shot CLI |
| R6: the log said captures are in `buildHash` | Fixed: the lockfile pins the grammars and the fingerprint covers the table |

Review focus: [src/core/parsing/parsers.ts](../../../../src/core/parsing/parsers.ts) (capture precedence), the new dependencies and `allowBuilds: false`, the regenerated golden file.
