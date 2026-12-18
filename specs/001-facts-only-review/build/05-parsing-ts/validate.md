# 05 validation

## Round 1

R20 (highlight data), R23 (unparseable file) and the model shape (`parseError`, `captures`) pass; the grammar, install-script and determinism risks pass.

| Finding | Result |
|---|---|
| "Unparseable file" is still `@wip` | Kept: its display half (note, no inner structure) is the viewer's; the build plan names only a model-level test for 05a |
| No per-blob parse cache | Fixed: parses are cached by language and text |
| Not re-run: fresh `pnpm install` exit code | Re-run by the builder: see the log |

## Round 2 (whole chunk)

R16, R20, R23, the model shape, the dependency install, WASM and determinism risks pass. Findings: a broken table cell in build-plan.md (fixed); the missing parse cache (fixed, see review.md R3). "Entities inside a file" and "Unparseable file" stay `@wip` (viewer halves in chunks 11 and 16).
