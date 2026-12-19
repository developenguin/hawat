# 13 log

- Stacked on chunk 12. No new dependencies.
- Contracts: a "⚠ Breaking · n" group, then "Other changes · n" (an empty group is not shown); inside each, contracts grouped by file path in the model's order, which is sorted. A row shows `⚠` (breaking only) and the status symbol, the name, and `kind · Breaking · <label>` as visible text; the label is the marker label of the status (added → New). The heading says "Contracts · n"; with none, "No contracts changed".
- Files: a folder tree, folders first, then files, each by name; each folder shows its count of changed files. A folder with one subfolder and no files merges into it (`src/cart/`), as the map will. The tree order is the Files-list order chunk 17's tab-order test uses.
- File rows show the marker symbol and label, the file name (`old → new` for a rename, struck through when removed), `+a −r` for a lockfile, "Couldn't be parsed; shown as text" for an unparseable file, and the model's notes ("Line endings only", "Mode … → …").
- Review R1: collapsible folders (`<details open>`, everything open at the start) and the single-subfolder merge follow the mockup (`▸ src/cart/  5`) and the map's rule; the "Content not included" note on rows was removed, since the design puts that text in the code pane. Ask the user in the visual check whether folders should collapse.
- Sorting uses UTF-8 byte order (`compare.ts`), like the model.
- Rows aren't selectable yet: selection and its URL hash are chunk 17.
- Folders are `<details open>`: keyboard operable without code.
- "Lockfile not inlined" is proven by reading the review file: a lockfile line is not in it. "Unparseable file" keeps `@wip`: its text diff is chunk 16. "Statuses never rely on colour alone" keeps `@wip`: map nodes and diff lines come later; the list rows are tested through their symbols and labels.
- Playwright fixtures gained a rich review (breaking removal, a changed component, an added contract, a lockfile with 812 added and 40 removed lines, a binary file, a syntax error, a removed and a new file) and a body-only change.
