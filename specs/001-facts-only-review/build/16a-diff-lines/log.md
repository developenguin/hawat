# 16a log

- Based on master. No new dependencies.
- Chunk 16 was built as one change of about 1,070 added lines, over the PR limit (1,000), so it is split here: 16a is the plain logic behind the diff view and its unit tests; 16b (stacked on this one) is the code pane that uses it. The build plan is updated.
- `diff-lines.ts`: lists every line of a changed file once, with its base and head line numbers. The lines of the hunks come from the model; the unchanged lines between and around them are read from the head text, so a hidden gap can be opened. `shownLines` picks the lines to show: the hunks' lines, and with a clip only those inside the clip. A clip that holds no added or removed line is ignored, so the change that made a contract a change is never folded away (the review found this; a props type just above its component is the usual case). `layoutRows` folds each run of hidden lines into one gap that says how many lines it hides and how many of them changed.
- `highlight.ts`: tree-sitter capture names go to the seven categories of interface-viewer.md by the part before the first dot (`keyword.control` is a keyword). A line is cut at the highlights that cover it, including a comment or string that started on an earlier line. Pieces are found by binary search on the sorted highlights.
- Scenarios: none change here; they are proven in 16b.
