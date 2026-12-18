# 05 review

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

## Round 2 (whole chunk: parser, highlights, parse errors, entities)

| Finding | Result |
|---|---|
| R1: `export declare …` produced no entity | Fixed: ambient declarations are unwrapped inside `export`; test |
| R2: an overloaded component split into `function:Foo` and `component:Foo` | Fixed: function entities named like a component are that component; test |
| R3: parse cache per blob id missing (design) | Fixed: parses are cached by language and text for the run; design.md restored; test |
| R4: `(() => 1)`, `as` and `satisfies` initializers were variables | Fixed; test |
| R5: stale "05b" wording | Fixed |

Plan table cell broken by the split (validator): fixed.

Review focus: [src/core/parsing/extract-entities.ts](../../../../src/core/parsing/extract-entities.ts), capture precedence in parsers.ts, new dependencies, regenerated golden file.
