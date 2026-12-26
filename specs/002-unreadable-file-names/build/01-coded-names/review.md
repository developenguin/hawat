# 01: Review

## Round 1

| Finding | Severity | Outcome |
|---|---|---|
| R1: no tests for `resolve-import.ts` and `tsconfig.ts` as the design requires | block | Added; each `nameFromText` call was swapped back to `posix.join` and a test failed every time |
| R2: README's newline and `"` limit worded too narrowly | fix | Reworded |

## Round 2

No findings.
