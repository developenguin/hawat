# 0004: Harness-agnostic core, Claude Code first

Status: accepted

## Context

A standalone CLI is easily forgotten. Engineers review for others while building in their own agent harness, so the harness is the natural entry point. Teams use different harnesses.

## Decision

- Core exposes the pipeline and an AI annotation contract: prompt, output schema, validator.
- Harness adapters run the AI step and expose Hawat to the user. The Claude Code plugin is the first adapter.
- Where an MVP choice favours one harness, Claude Code wins.

## Consequences

- The core never imports harness code (Constitution 9).
- Facts-only reviews work without any harness (Constitution 7).
- Each new harness needs only an adapter.
