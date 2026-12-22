# 17b review

Round 1 (reviewer, fresh). One blocking finding, five fixes, four notes.

| # | Finding | Result |
|---|---|---|
| R1 (block) | Comments on the grey band of marked lines in dark mode had 4.25:1 contrast; 4.5:1 is the minimum | Fixed: the band is a palette colour (`--marked-band`, lighter in dark mode) and the palette test now checks text and every syntax colour on it |
| R2 | The marked-line bar was 3 px; the design says it is the same as a selected row's (6 px) | Fixed: 3 px border plus a 3 px inner shadow, so the numbers don't shift |
| R3 | Scrolling to a selection deep in a file scrolled the tabs out of sight | Fixed: the tabs are pinned to the top of the pane. Browser test added. A design choice, listed in the PR |
| R4 | The offline test no longer opened the pull request review | Fixed: "pr" added |
| R5 | A comment said a neighbour shows only its name | Fixed |
| R6 | The offline test visited map nodes in one map state only | Fixed: nodes and entities are visited at Base and at Head |
| R7 | Shrinking the window permanently shrank dragged widths | Fixed: dragged widths are kept; only what is drawn is cut down, and it grows back. Browser test added |
| R8 | The link stores the asked tab, not the shown one | Left: the link reopens the same view; noted in the log |
| R9 | Alt, Ctrl or Cmd with an arrow key on a border resized it (Alt+Left is Back) | Fixed |
| R10 | The look of the tabs, band, border strips and the 16 px step have no recorded approval | Open for the user: listed in the PR with screenshots |

Round 2 (reviewer, fresh). No blocking finding; five fixes, notes.

| # | Finding | Result |
|---|---|---|
| R1 | The offline test never opened a folded gap (it only exists in the Diff tab, which was visited first and then left) | Fixed: gaps are opened while Diff shows, first one again until none is left; the test requires that at least one was opened |
| R2 | The pinned tabs stopped 8 px below the pane's top (the pane's padding) | Confirmed in a browser (8 px). Fixed with `top: -8px`; the test checks the tabs sit at the pane's top |
| R3 | A drag redrew the whole page on every mouse move | Fixed: only the page's widths change while dragging; the state is saved when the button is released |
| R4 | Moving one border in a shrunken window saved the other pane's cut-down width | Fixed: only the moved side is saved. Test added |
| R5 | The Base half of the scroll test could not fail | Fixed: the function is on different lines at base and head and the file is long enough not to be clamped; checked by removing `key` and watching the test fail |
| R6 | Design choices without recorded approval | Open for the user, listed in the PR |
| R7 | A file with nothing marked keeps the old scroll position | Left; log text corrected |
| R8 | Line splitting repeated | Fixed: `textLines` is shared. The empty-file message is left |
| R9 | Dimmed tabs have about 3.8:1 contrast | Left: disabled controls are exempt under WCAG; Constitution 14 doesn't state the exception, so it is listed in the PR |
| R10 | The grab strip covered the left pane's scrollbar | Fixed: it reaches 1 px left of the line and 7 px right |
