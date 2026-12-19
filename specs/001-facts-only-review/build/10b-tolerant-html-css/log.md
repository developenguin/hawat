# 10b log

- Chunk added after 10 at the user's request ("add both") after review finding R1 of chunk 10: the pinned grammars report errors on valid HTML and CSS. ADR 0012 records the decision.
- Dependencies, asked and approved: `parse5` 8.1.1 (MIT; `entities` BSD-2-Clause) and `css-tree` 3.2.1 (MIT; `mdn-data` CC0-1.0, `source-map-js` BSD-3-Clause). None runs install scripts.
- `@types/css-tree` was not added (a dev dependency needs approval): `src/core/parsing/css-tree.d.ts` declares the fields read.
- HTML and CSS entity, contract and import extraction reads the text, not the tree-sitter tree. Behaviour kept: names, kinds, merging, nested rules named with their parent selector, `<template>` contents included, script and style elements with an id counted.
- HTML element ranges come from parse5 source locations: an element closed implicitly ends where the parser closed it, which can include the line break before the next element.
- CSS: `@keyframes` also matches vendor-prefixed names; `@import` is read at the top level only, with a string or `url()` first.
- Not handled: a selector css-tree cannot parse (kept as raw text) gives no class or id contracts; comments inside selectors stay in rule names.
- Goldens: unchanged.
