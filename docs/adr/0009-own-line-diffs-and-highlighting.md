# 0009: Line diffs with jsdiff, highlighting from tree-sitter

Status: accepted

## Context
`git diff` output can differ between git versions, which breaks byte-identical reviews across machines. Viewer-side highlighters add large dependencies.

## Decision
- Line diffs are computed with `diff` (jsdiff, BSD-3-Clause), pinned.
- Renames are detected only for identical content.
- Syntax highlighting comes from the tree-sitter grammars' highlight queries, computed at generation time.

## Consequences
- Diff output depends only on Hawat's pinned dependencies.
- Edited-and-moved files appear as removed plus added.
- Languages without a grammar are not highlighted.
