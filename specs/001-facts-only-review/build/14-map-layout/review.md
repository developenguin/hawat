# 14 review

| Finding | Result |
|---|---|
| R1 (block): a renamed node showed only the new name | Fixed: `old → new`, shared `displayName` |
| R2: the rename test didn't check the visible name | Fixed: checks `a.ts → b.ts` and that no `b.ts` node exists |
| R3: pinch zoom dropped | Fixed: non-passive wheel in `use-pan-zoom.ts` (a trackpad pinch is a wheel event); touch gestures are out by decision |
| R4: names overlapped the status label | Fixed: width counts the symbol and label; long names are clipped with an ellipsis |
| R5: pan used pixels as SVG units; no pointer cancel | Fixed |
| R6: edge keys without a separator | Fixed: `\0`, UTF-8 order |
| R7: the breaking ring relied on `outline` | Fixed: a second rectangle |
| R8: no unit tests for the map model | Added `map-model.test.ts` |

Review focus: `src/viewer/map-layout.ts`, `src/viewer/use-pan-zoom.ts`, `new dependency @dagrejs/dagre` (MIT, with `@dagrejs/graphlib`, MIT).
