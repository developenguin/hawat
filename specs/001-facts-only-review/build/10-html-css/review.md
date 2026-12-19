# 10 review

## Round 1

| Finding | Result |
|---|---|
| R1 (block): the pinned grammars give ERROR nodes on valid input (bare `&` or `<` in HTML text, `@media (width >= 600px)`, `@import "x" layer(x)`), so such files are shown as unparseable | Open: needs the user's decision (relax the rule for HTML and CSS, pin other grammar versions, or accept); probed and recorded in the PR |
| R2: nested CSS rules lost their parent selector and unrelated rules merged | Fixed: named with the parent selector; test |
| R3: `imports()` test loosened | Fixed: replaced by syntax-error tests for HTML and CSS |
| R4: syntax-error test covered CSS only | Fixed: HTML case added |
| R5: duplicated merge code | Fixed for HTML and CSS: shared `rememberContract` and `rememberEntity`; the older copies in the TS extractors are left for a later cleanup |
| R6: comments in selectors, `@property`, encoded hrefs, `<link>` of any `rel` | Accepted: logged |

Review focus: [src/core/parsing/extract-css.ts](../../../../src/core/parsing/extract-css.ts) (rule naming), [src/core/parsing/extract-html.ts](../../../../src/core/parsing/extract-html.ts), [src/core/graph/resolve-import.ts](../../../../src/core/graph/resolve-import.ts) (`resolveAsset`), parse errors on valid input (R1).
