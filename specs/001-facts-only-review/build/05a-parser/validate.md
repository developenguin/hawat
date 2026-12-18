# 05a validation

## Round 1

R20 (highlight data), R23 (unparseable file) and the model shape (`parseError`, `captures`) pass; the grammar, install-script and determinism risks pass.

| Finding | Result |
|---|---|
| "Unparseable file" is still `@wip` | Kept: its display half (note, no inner structure) is the viewer's; the build plan names only a model-level test for 05a |
| No per-blob parse cache | Deferred to 05b / chunk 19 (logged) |
| Not re-run: fresh `pnpm install` exit code | Re-run by the builder: see the log |
