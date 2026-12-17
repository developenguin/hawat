# 0002: Self-contained HTML viewer from a JSON change model

Status: accepted

## Context

Reviewers need an interactive, visual review that drills down to code, opens anywhere and can be shared.

## Decision

The pipeline writes a JSON change model. A template renders it into one HTML file with data, code of touched files, scripts and styles inlined. No server.

## Consequences

- Opens offline in any browser; can be attached or shared.
- Drill-down is limited to what is inlined: the touched files on both sides plus what the change model references.
- Very large change sets produce large files. A serve mode is a later option.
- The change model is the contract between pipeline and viewer; viewer work can proceed on fixtures.
