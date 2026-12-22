# 0012: parse5 and css-tree for HTML and CSS facts

Status: accepted

## Context

The pinned tree-sitter grammars report errors on valid input: a bare `&` or `<` in HTML text, range media queries (`@media (width >= 600px)`), `@import "x" layer(x)`, a block as a custom property value. Under ADR 0001 such a file is unparseable (R23): no entities, contracts or edges, and the review says it could not be parsed. Both grammars are at their latest release.

## Decision

- Entities, contracts and references of HTML and CSS come from parse5 8.1.1 and css-tree 3.2.1. Both recover from every input, so HTML and CSS files are never unparseable.
- The tree-sitter grammars stay for highlighting only; a highlight from a partial tree states no fact.
- Licences: parse5 and css-tree are MIT; their runtime dependencies are BSD-2-Clause (`entities`), CC0-1.0 (`mdn-data`) and BSD-3-Clause (`source-map-js`), all compatible with MIT.

## Consequences

- Each HTML and CSS file is parsed twice, by the grammar and by the tolerant parser.
- Line ranges come from the tolerant parser, highlights from the grammar; they can differ in a few recovery cases.
- Parse errors the tolerant parsers recover from are not reported.
- css-tree ships no types: `@types/css-tree` (MIT, a development dependency) provides them.
- TypeScript and JavaScript are unchanged: syntax errors still make a file unparseable.
