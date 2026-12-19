# 10b review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): nested CSS rules without `&` were dropped (css-tree returns raw text) | Fixed: raw text parsed again as a stylesheet; test |
| R2: custom properties in nested at-rules | Fixed with R1 and the earlier walk over the rule block; tests |
| R3: HTML walk overflowed the stack at about 7000 nested elements | Fixed: explicit stack; test with 20000 levels |
| R4: ranges ran to the line break after implicitly closed or unclosed constructs | Fixed: ranges end at the last non-whitespace character; tests |

Review focus: [src/core/parsing/extract-css.ts](../../../../src/core/parsing/extract-css.ts) (raw nested rule expansion), [src/core/parsing/extract-html.ts](../../../../src/core/parsing/extract-html.ts), [src/core/parsing/parsers.ts](../../../../src/core/parsing/parsers.ts) (HTML and CSS are never unparseable), the two new dependencies and ADR 0012.
