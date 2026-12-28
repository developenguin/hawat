# 0017: PR descriptions are rendered with react-markdown

Status: accepted

## Context
Descriptions are Markdown written by others and shown in a self-contained file that loads nothing (Constitution 12).

## Decision
`react-markdown` 10.1.0 with `remark-gfm` 4.0.1 (tables, task lists, strikethrough, bare links). Raw HTML shows as text, comments are removed, images are replaced by alt text (the default renderer would load them), and only `http`, `https` and `mailto` links are clickable.

Both approved by the maintainer. Both are MIT; of the 104 packages installed for the trial, 103 are MIT and 1 ISC, all compatible with MIT.

Tried on the description of PR #35: headings, lists and code render. It has no table. By default an image is loaded and a `javascript:` link gets an empty address, so both are overridden.

## Consequences
The review file grows by about 165 KB before compression. Text from a PR cannot run or load anything.
