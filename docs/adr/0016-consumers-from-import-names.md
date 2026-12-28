# 0016: Consumers come from imported names

Status: superseded by 0018

## Context
A review says who uses a changed item. It must be deterministic and fast, and work without installed dependencies.

## Decision
Read the names in import and export statements and follow re-exports. No type checker.

## Consequences
- Amends ADR 0013: a consumer behind a re-export has its content in the review, though it is more than one step out. It is not on the map.
- `import * as`, `require()` and `import()` count as using every name.
- Use without an import (globals, strings, reflection) is not seen.
- The review says "none found in this repository", never "unused".
