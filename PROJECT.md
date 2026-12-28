# Project

## Architecture

A pipeline of pure stages between two I/O edges: git on one side, the review file on the other. Only a later AI-annotation stage will be non-deterministic (ADR 0003).

| Stage | Does |
|---|---|
| Resolve | Turns a PR, range or the current work into exact base and head ids; fetches into `refs/hawat/` when needed |
| Snapshots | Reads both sides from git's object store, or the working tree for current work (ADR 0007) |
| Changes | Pairs files, detects renames, computes line diffs (ADR 0009) |
| Extract | Parses supported files with tree-sitter: entities, contracts, imports, highlighting. TypeScript finds where imported names come from (ADR 0018) |
| Compare | Contract changes and breaking flags, import graphs, neighbours |
| Model | Canonical JSON change model and fingerprint |
| Render | One self-contained HTML file: template + viewer bundle + model (ADR 0002, 0008) |

Spec 001 design: `specs/001-facts-only-review/design.md`.

## Structure

```
src/cli/        hawat entry point
src/core/       pipeline stages (harness- and process-agnostic, Constitution 9, 10)
src/store/      review files, git exclude entry, clean
src/viewer/     React viewer, built by Vite into dist/viewer/
plugin/         Claude Code plugin (adapter)
test/fixtures/  scripts that build fixture repositories
test/golden/    expected change models
test/viewer/    Playwright tests (*.spec.ts)
```

## Commands

| Command | Does |
|---|---|
| `pnpm install` | Install dependencies and build the viewer bundle |
| `pnpm add --global .` | Put `hawat` on PATH |
| `pnpm test:setup` | Install Playwright browsers (contributors) |
| `pnpm check:fast` | Lint and format check |
| `pnpm check` | Lint, format check, types, unit, integration and viewer tests |
| `pnpm test:perf` | Performance test (R25), not part of `pnpm check` |
| `pnpm format` | Apply formatting |
