# 0001: TypeScript with WASM tree-sitter

Status: accepted

## Context

Extractor, CLI and HTML viewer all need code. The extractor must produce identical output on every OS and CPU (Constitution 1).

## Decision

TypeScript for everything. Parse with web-tree-sitter and pinned WASM grammars.

## Consequences

- One language across extractor, CLI and viewer.
- WASM parsing behaves the same on every platform; native bindings would not guarantee that.
- Slower than native parsing; acceptable for PR-sized inputs.
- Rust tools such as sem cannot be embedded; their ideas can be reimplemented.
- HTML and CSS facts come from tolerant parsers instead (ADR 0012); the grammars only highlight them.
