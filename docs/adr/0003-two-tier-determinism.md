# 0003: Deterministic core, best-effort AI annotations

Status: accepted

## Context

Reviewers must get the same result for the same change set. Hosted and local model inference cannot guarantee identical output across machines. Storing results centrally would guarantee it but adds shared state to a local-first tool.

## Decision

- The core (resolve, checkout, extract, validate, render) is deterministic and identical for every reviewer.
- AI annotations are best-effort stable, with guardrails: enumerated output where possible, majority vote over repeated runs, grounding and coverage validation, consistency checks against facts, and evals with a stability metric.
- AI output never decides what code is shown or hidden.
- Shared stored results (git notes or CI) are a later, optional add-on.

## Consequences

- Two reviewers always see the same facts, structure and code; AI wording and emphasis may differ.
- The viewer must make the facts/AI split obvious.
- Majority vote multiplies AI cost per review.
- Stability becomes a measured, gated quality, not a promise.
