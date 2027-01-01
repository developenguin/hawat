# 06-graph

- The small graph is three columns of buttons, not a drawing: it stacks, takes keyboard focus and needs no layout code.
- Boxes show full paths; the item's box shows its name.
- A folder keeps what the reader chose (or what picking a file opened) when unchanged files are hidden or shown.
- README screenshots retaken, dark mode as before.

## Review and validation, round 1

- Fixed: an unchanged file's graph ignored links from before the change; no test that links between changed files stay; no stacking in a narrow pane; changed files unmarked in the graph (mockup); "Nothing found" for imports never read; dead code; faint box borders.
