# 0015: File names that aren't UTF-8 are shown as byte codes

Status: accepted

## Context
A file name is bytes with no recorded encoding. Reading it as UTF-8 loses the bytes, so current-work reviews dropped such files and two names could look alike.

## Decision
- Such files are reviewed like any other, in every kind of review.
- The change model carries a reversible coded name (`caf\xE9.txt`), not a guessed reading.
- Rules: `specs/002-unreadable-file-names/interface-file-names.md`.

## Consequences
- Names are never invented; an old Latin-1 name reads less well than a guess would.
- A valid name containing `\x` plus two hex digits shows its backslashes doubled.
- Code that opens a file or names it to git converts the path back to bytes.
