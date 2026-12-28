# 0018: TypeScript finds where imported names come from

Status: accepted (supersedes 0016)

## Context
0016 rejected a type checker as slow and needing installed dependencies, without trying one. An own walk over re-exports then failed four reviews.

On 226 export, hand-on and import combinations: own walk 184, TypeScript 6 198, TypeScript 7 154 (226 with a whole-file rule for old-style files). TypeScript 7 takes 0.5 s for 1,661 files, with nothing installed.

## Decision
`typescript` 7 is a runtime dependency (Apache-2.0, as are its platform binaries; compatible with MIT). It only answers where a name comes from. It reads snapshot text from memory and uses Hawat's path resolution.

## Consequences
- A native binary, one per platform (about 30 MB), unlike ADR 0001's WASM. Output stays identical: the version is pinned and Hawat sorts everything it takes from it.
- It runs as a separate program. On a platform TypeScript ships no binary for, Hawat fails on a change with TypeScript or JavaScript in its repository.
- A consumer behind a re-export has its content in the review, though it is more than one step out. It is not on the map (amends 0013).
- Files without traceable names (old-style `module.exports`, images) over-list rather than miss.
- Use without an import (globals, strings, reflection) is not seen.
- The review says "none found in this repository", never "unused".
