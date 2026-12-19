# 09 review

## Round 1

| Finding | Result |
|---|---|
| R1: shorthand `path`, spread objects and JSX spread props made children join to the wrong path | Fixed: skipped with their children; test |
| R2: a route array by name resolved to any declarator in the file | Fixed: top-level `const` only; test |
| R3: dead export `joinPaths` | Fixed |
| R4: pairs nested in an endpoint's options counted as endpoints | Fixed: only the returned object's pairs; test |
| R5: duplicate endpoint names with different forms drop the later one | Accepted: logged |
| R6: msw `rest.get` and similar read as endpoints | Accepted: follows the interface heuristic; logged |

Review focus: [src/core/parsing/extract-endpoint-contracts.ts](../../../../src/core/parsing/extract-endpoint-contracts.ts) (route joining, skipped routes, receiver heuristics).
