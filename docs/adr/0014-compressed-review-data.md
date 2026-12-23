# 0014: The review data is compressed with Node's gzip

Status: accepted (2026-12-23)

## Context
A change of 100 files gave an 11.66 MB review file against a 5 MB budget: the file holds the full text and highlighting of every changed file and its neighbours. Node builds can use different compression libraries, so Node's gzip does not give the same bytes everywhere. A compressor written in JavaScript would, at the cost of a dependency.

## Decision
- The change model is stored in the review file as gzip in base64, made with Node's own `zlib`, and unpacked in the browser with `DecompressionStream`.
- What must be the same on every machine is the review: the change model and its fingerprint (Constitution 1). The compressed bytes may differ between machines; on one machine the file is identical from run to run.

## Consequences
- The 100-file review is about 3.7 MB and draws in about 0.2 s.
- No new dependency.
- Two review files are compared by fingerprint, not by their bytes, across machines.
- The model is not readable in the file's source.
