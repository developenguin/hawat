# 14 log

- Stacked on chunk 13, which is stacked on 12 and the plugin chunk; it does not contain chunks 09, 10 or 10b (open PRs). Consequence: the scenario "CSS and HTML connections" can't be proven here (the model has no HTML or CSS edges without chunk 10) and keeps `@wip`; add its Playwright test once chunk 10 is merged.
- Dependency: `@dagrejs/dagre` 3.1.5 (MIT, approved), exactly pinned.
- `map-model.ts` builds the union of both states: a node per changed file (new: head only, removed: base only, changed and renamed: both) and per neighbour; edges are the union of both graphs, base edges mapped through renames (`previousPath` onto the file's one node). Nodes and edges are sorted by path before layout, so the model's order can't move a node.
- `map-layout.ts`: dagre, left to right, `nodesep` 24, `ranksep` 64, margin 12, node height 32, width 160 to 280 by the name's length (8 px a character plus 96). Entity rows (20 px each) and folder boxes arrive in chunk 15. The layout runs once over the union; the Base/Head toggle only decides which nodes and edges are drawn, so nothing moves.
- A neighbour is drawn only while one of its connections is visible in the selected state. A changed file is drawn in every state it exists in. No changed file is dropped from the union.
- Node: border style per status (solid new, dashed changed, dotted removed with a struck name, thin renamed and unchanged), symbol and name on the left, status label on the right, full path in the tooltip and the accessible name (`path, Status`; a file with a breaking contract also shows `⚠` and "Breaking"). A renamed file is one node named `old → new`.
- Pan by dragging, zoom with the wheel (0.2 to 4), Fit resets. Pinch zoom isn't implemented.
- Not done in this chunk: the node's breaking ring is an outline, to check in the visual review; selection is chunk 17.
- Scenarios: `@wip` removed from "Changed files and neighbours", "Before and after", "Renamed file", "Other files are never dropped", "Toggle keeps positions". Still `@wip`: "CSS and HTML connections" (needs chunk 10), "Entities inside a file" and "Large maps start collapsed" (chunk 15), "Statuses never rely on colour alone" (diff lines, chunk 16).
- Visual check pending: map spacing, node look, the breaking ring.
