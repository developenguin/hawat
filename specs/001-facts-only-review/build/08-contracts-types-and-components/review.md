# 08 review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): props type declared after the component not found | Fixed: type declarations are collected before any contract; test |
| R2 (block): interface declarations not merged | Fixed: declarations of one name merge; test |
| R3 (block): `export const K = class {…}` was a variable | Fixed: class kind; test |
| R4: `export default abstract class` | Fixed; test |
| R5: class method overloads split | Fixed: signatures replace the implementation, `overload removed`; test |
| R6: class index signature named with its type | Fixed; test |
| R7: object ↔ non-object alias not breaking | Fixed: `type changed`; test |
| R8: non-object alias form omitted type parameters | Fixed; test |
| R9: unannotated interface method return compared as text | Fixed: members with signatures compare by the function rules; test |
| R10: destructured rest became a required prop | Fixed; test |
| R11–R13: missing tests, one test file for all kinds, duplicate helpers | Fixed: class, interface and type, enum and component test files; shared fixtures |
| R14: generic local alias props | Accepted: pseudo-prop, logged |

Validator also found: call and construct signature lines (`()(): void`), JavaScript class fields, `forwardRef` type arguments. Fixed with tests.

Review focus: [src/core/parsing/extract-type-contracts.ts](../../../../src/core/parsing/extract-type-contracts.ts), [src/core/parsing/extract-contracts.ts](../../../../src/core/parsing/extract-contracts.ts) (declaration order, merging), [src/core/contracts/compare-contracts.ts](../../../../src/core/contracts/compare-contracts.ts) (member rules).
