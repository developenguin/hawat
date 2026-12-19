# 07 review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): `export default X` of an imported or later-declared name gave no contract | Fixed: defaults are resolved after all locals are known; imported names are a `variable`; tests |
| R2 (block): later `export namespace N` block replaced the earlier | Fixed: blocks merge; test |
| R3 (block): reasons used bound names for destructured parameters instead of `{…}` | Fixed: reasons read `{…}`, forms keep the names; test no longer rewrites the expectation |
| R4: a component exported through `export { Card }` was a function contract | Fixed; test |
| R5: CommonJS exports not built | Open: needs the user's decision (this chunk or its own); recorded in the PR |
| R6: one test file for all kinds | Accepted: kinds are few in this chunk; split when 08–10 add theirs |
| R7, R8: dead conditional, no-op replace | Fixed |
| R9: `this` parameter counted as positional | Fixed; test |
| R10: scenario test passes on empty output | Accepted: other tests in the file prove extraction of the same form |

Validator also found: contracts were not sorted breaking first (interface). Fixed; goldens regenerated; test.

Review focus: [src/core/parsing/extract-contracts.ts](../../../../src/core/parsing/extract-contracts.ts) (export forms and merging), [src/core/contracts/compare-contracts.ts](../../../../src/core/contracts/compare-contracts.ts) (breaking rules).
