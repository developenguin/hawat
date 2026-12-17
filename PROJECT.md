# Project

## Architecture

A pipeline. Each stage reads the previous stage's output; only the annotate stage is non-deterministic.

| Stage    | Does                                                                                                              | Deterministic             |
| -------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Resolve  | Turns PR numbers, URLs or refs into exact base/head SHAs                                                          | Yes                       |
| Checkout | Full-repo worktrees at base and head, so extraction sees the whole codebase, not only the diff                    | Yes                       |
| Extract  | Parses both sides (web-tree-sitter, WASM grammars) into facts: entities, contracts, dependencies, hunks, coverage | Yes                       |
| Annotate | Asks the AI, through a harness adapter, for intent, group labels and risk rationale, citing fact IDs              | No (best-effort, guarded) |
| Validate | Checks grounding, coverage and consistency of annotations against facts                                           | Yes                       |
| Render   | Writes one self-contained HTML file from the change model                                                         | Yes                       |

Why: see `docs/adr/`. Determinism split: ADR 0003. Harness split: ADR 0004.

## Structure

Set by the first feature's design. Constraint: core code, harness adapters and intent-source plugins live in separate modules (Constitution 9, 10).

## Commands

| Command           | Does                             |
| ----------------- | -------------------------------- |
| `pnpm install`    | Install dependencies             |
| `pnpm check:fast` | Lint and format check            |
| `pnpm check`      | Lint, format check, types, tests |
| `pnpm format`     | Apply formatting                 |
