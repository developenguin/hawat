# 15 log

- Stacked on chunk 14 (the branch of PR 23). No new dependencies.
- Entities: a changed supported file lists its entities as rows under the header, 20 px each. Rows are in fixed slots over the union of both states, so the node's height and every position stay put when the state toggles; a row shows only in the states it exists in (new: head, removed: base). Each row has a symbol and a visible label and the accessible name `name, Label`.
- Folders: the map's folder tree merges a folder with one subfolder and no files (`src/cart/`). Expanded folders are boxes with a 12 px padding and a 20 px header (`▾ name · changed files`); the layout is a dagre compound graph, and every leaf grows by the padding of the boxes around it so boxes never overlap. Edges are drawn between the real node borders, not along dagre's points.
- Collapse: above 150 changed files plus neighbours every folder starts collapsed into a node `▸ name · n` (n counts all changed files inside, whatever the state). Clicking (or Enter or Space on) a collapsed folder expands it one level; clicking an expanded folder's header collapses it and its subfolders. Edges to and from hidden files merge onto the folder node, one per connected node. The Files list isn't affected.
- Not done: selecting a file expands the folders on its path (selection is chunk 17).
- The pan hook captures the pointer only once it moved 3 px from where it was pressed (capturing on press redirected the click to the SVG, so no folder could be clicked), and releases on lost capture.
- A collapsed folder's tooltip lists its changed files; an expanded folder's count is every changed file inside it, whatever the state of its subfolders.
- Scenarios: `@wip` removed from "Entities inside a file" and "Large maps start collapsed".
- Visual check pending: folder boxes, collapsed nodes and merged edges (interface-viewer.md, "Visual check pending").
