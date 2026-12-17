# Vision

## Problem

LLM-assisted development produces more code, in bigger PRs and in sets of related PRs. Reviewers lose the overview. Guardrails (types, tests, checks) reduce the need to read every line, but people still need to know what changed in the product and how it works.

## Who it is for

- **Primary:** software engineers reviewing one PR or a set of related PRs, often while building their own work.
- **Secondary:** less technical stakeholders who need to understand what a change does and what it affects.

## What Hawat is

A local-first tool that turns a change set into a self-contained, interactive HTML review. It shows what the changes mean and how they relate to each other and to the previous situation: contracts, components, flows, dependencies. Every element drills down to the actual code.

- **Deterministic core:** facts derived from git and parsing. Identical for every reviewer.
- **AI annotations:** intent, grouping labels, risk rationale. Grounded in the facts, best-effort stable, always marked as AI.
- **Entry point:** Claude Code first. The core is harness-agnostic, so other harnesses can plug in.
- **Intent sources:** pluggable (PR text, repo docs and ADRs, trackers, Hex specs). Not tied to any one process.

## What Hawat is not (v1)

- Not a commenting or approval tool. Line comments and approvals stay in the code host.
- Not a bug finder or a replacement for linters, tests or AI reviewers.
- Not a hosted service.
- Not a published package. Install from source.

## Direction

- Optional shared stored results (git notes, CI) for identical AI annotations across reviewers.
- More languages beyond TS/JS, HTML and CSS.
- Other harnesses and AI providers.
- Publishing as a package.

## Measure of success

A reviewer has the information and tools to decide whether a change set is safe to approve, faster and with more confidence than from the diff alone.
