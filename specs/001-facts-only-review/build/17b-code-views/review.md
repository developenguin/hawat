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
