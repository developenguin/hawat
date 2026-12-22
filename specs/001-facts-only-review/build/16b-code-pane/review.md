# 16b review

Three rounds (the first on the whole chunk before it was split into 16a and 16b).

| Finding | Result |
|---|---|
| Round 1 block: a contract whose lines only held unchanged lines hid the change | Fixed: such a clip is ignored (16a) |
| Round 1 block: a removed contract of a renamed file showed nothing | Fixed: found by the file's old path, unit-tested |
| Round 1 block: the colour test missed breaking items and could pass with no rows | Fixed |
| Round 1 block: the chunk was over the line limit | Fixed: split into 16a and 16b |
| Round 1: hidden words could widen the page; before and after lost line breaks; piece keys cost grew with the square of the pieces; duplicated list types | Fixed |
| Round 2 block: the colour test never looked at removed nodes (Base only) or the rename symbol | Fixed: both map states, every status must occur, each symbol checked against its label |
| Round 2: diff was on white, not the code background | Fixed |
| Round 2: changes just outside a clip stay folded | Open question for the user, written in the logs |
| Round 2: identical breaking reasons were React keys | Fixed: shown once |
| Round 3: two wrong sentences in the log | Fixed |

Review focus: `src/viewer/diff-view.tsx` and `src/viewer/styles.css` (the look: visual check), `src/viewer/selection.ts`.
