# 0006: pnpm, Oxlint, Biome formatter, Vitest

Status: accepted

## Context

Greenfield TypeScript repo. Determinism needs exact pins. Oxfmt is still 0.x; a changing formatter makes noisy diffs.

## Decision

- pnpm with exact versions and a committed lockfile.
- Oxlint with type-aware rules (oxlint-tsgolint) for linting.
- Biome for formatting only.
- `tsc --noEmit` for types.
- Vitest for unit and integration tests; Playwright for the viewer once it exists.

## Consequences

- Two tools for lint and format, two configs.
- Revisit Oxfmt when it reaches 1.0.
