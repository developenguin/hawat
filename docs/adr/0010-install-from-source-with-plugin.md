# 0010: Install from source; the repo is a Claude Code plugin marketplace

Status: accepted

## Context
Hawat is not published (VISION). Claude Code is the first entry point (ADR 0004). Node 26 runs TypeScript with erasable syntax directly.

## Decision
- Install: clone, `pnpm install` (builds the viewer bundle), `pnpm add --global .` (puts `hawat` on PATH).
- The CLI runs from TypeScript source through Node's type stripping; no CLI build.
- The repository root holds a plugin marketplace; the plugin in `plugin/` provides the `hawat` skill (`/hawat:hawat`), which calls the `hawat` CLI.

## Consequences
- Source must use erasable TypeScript only (no enums, namespaces with values, or parameter properties).
- The plugin depends on `hawat` being on PATH and says so when it is not.
- Updating means `git pull` and `pnpm install`.

## Changes
- 2026-12-23: the command was `pnpm link --global`, which pnpm 11 no longer accepts without a folder. Updating also needs `pnpm run prepare`: `pnpm install` skips it when no dependency changed.
