# 10b log

- Chunk added after 10 at the user's request ("add both") after review finding R1 of chunk 10: the pinned grammars report errors on valid HTML and CSS. ADR 0012 records the decision.
- Dependencies, asked and approved: `parse5` 8.1.1 (MIT; `entities` BSD-2-Clause) and `css-tree` 3.2.1 (MIT; `mdn-data` CC0-1.0, `source-map-js` BSD-3-Clause). None runs install scripts.
- `@types/css-tree` was not added (a dev dependency needs approval): `src/core/parsing/css-tree.d.ts` declares the fields read.
- HTML and CSS entity, contract and import extraction reads the text, not the tree-sitter tree. Behaviour kept: names, kinds, merging, nested rules named with their parent selector, `<template>` contents included, script and style elements with an id counted.
- Ranges come from the parsers' source locations with trailing whitespace trimmed, so an implicitly closed element or an unclosed rule ends on its last character, not on the line break before the next construct.
- css-tree keeps a nested rule that does not start with `&` as raw text (with the declarations after it); the raw text is parsed again as a stylesheet, so `.a { .b {} }`, `.a { > .b {} }`, `div { span {} }` and rules inside nested at-rules are read as before.
- The HTML walk uses an explicit stack: 20000 nested elements are read.
- CSS: `@keyframes` also matches vendor-prefixed names; `@import` is read at the top level only, with a string or `url()` first.
- Not handled: a selector css-tree cannot parse gives no class or id contracts; comments inside selectors stay in rule names; `@property --x` declares no custom property.
- Goldens: unchanged.
