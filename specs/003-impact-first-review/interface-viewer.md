# 003: Viewer

Where the mockup differs, this file wins. Every spec 001 rule not mentioned here stays (header link and `Local · uncommitted work` badge, map switching side for a new or removed selection, disabled code tabs, lockfile and binary messages, file notes, empty states). Replaces the pane layout of [spec 001's viewer](../001-facts-only-review/interface-viewer.md); markers, code view, map and visual rules stay.

## Layout
```
┌ header: PR number, title · base → head · fingerprint · Legend ───────┐
│ description (formatted)                                             │
│ ┌ ⚠ 3 breaking changes · 1 with consumers not changed: FileSystem (3) ┐ │
├──────────────────────────────┬──────────────────────────────────────┤
│ [Review] [Full map]          │ selected item: before → after        │
│ Breaking contracts           │ Consumers · 5                        │
│ Other contracts              │ Around it (small graph)              │
│ Files (folder tree)          │ Code (only after "Show code")        │
└──────────────────────────────┴──────────────────────────────────────┘
```

- **Top block** stays on screen. Collapsed, the description shows 6 lines as drawn, with "Show all" (then "Show less"; no button when nothing is hidden); expanded, the block is at most 50% of the window and only the description scrolls, so the summary stays in view. Range and current-work reviews, and descriptions with nothing left to show, have no description.
- **Summary**: `⚠ N breaking changes` (`1 breaking change`), then `M with consumers not changed: name (count), …`, names in list order, with the file name added for `default` and repeated names (full path if still ambiguous) (count = consumers not changed; at most 5 names, then "and K more"). `0 with…` when all tracked ones are updated; that part is left out when none is tracked. Untracked ones add `K not tracked`. No breaking change: `No breaking changes`. A name selects that item.
- **Columns** scroll independently; the border between them resizes as before. Minimum widths 320 and 360 px. Below 1000 px they stack into one scrolling page, the top block scrolls with it, and an item picked by the reader scrolls to its detail (not the selection on load or from a link).
- **Contracts** are bordered cards: status, name, kind, consumer count and not-changed count (or "no consumers found", "not tracked"), breaking reasons. **Files** are the plain folder tree of today. Cards against tree rows is the difference R3 asks for.
- **Order**: two headings, Breaking and Other; under Breaking, files with a breaking contract that has a consumer not changed come first, each file once; each group under file headings (spec 001 R18), by path, then kind and name.
- **Folding**: when non-breaking contracts plus changed files exceed 20, "N other contracts" and "Files · N" start folded. A selection unfolds the group it is in.

## Detail
| Part | Contract | File |
|---|---|---|
| Heading | name · path | path |
| Before → after | contract forms, breaking reasons | — |
| Consumers | path, "not changed"/"changed", Show code | same |
| Around it | consumers → item → its file's imports | consumers → file → imports |
| Code | "Show code": Diff / Base / Head as today | same |

- No consumers: "No consumers found in this repository". Not tracked: "Consumers are not tracked for this kind", also for a file that isn't TypeScript, JavaScript, HTML or CSS and has no importer found.
- Lists over 10 consumers show the first 10 and "Show all N".
- Small graph: at most 8 boxes a side, then one "+K more" box; a click selects that file.
- "Show code" on a consumer shows that file with its import lines marked, with a link back to the item.
- "Show code" becomes "Hide code". Opening another item closes the code.
- "Show code" on a consumer opens the side named in the model (Head, or Base) with the lines marked; Diff is there for a changed one.
- An entity picked on the map shows its contract's detail (the first in list order), else its file's, with code limited to the entity.
- An unchanged file shows its path, "Unchanged", the graph from the import links with the note "Only files in this review", and Show code.
- Graph: "its file imports" from head (base for a removed file). Untracked consumers: a note in that place. Changed files come first, then by path. "+K more" is not clickable.

## Selection
On load without a link: the first breaking contract in the order above, else nothing ("Pick a contract or file").

## Full map
A tab over both columns, under the top block (below 1000 px, 70% of the window high). Same map as today, with a "Show unchanged files" checkbox, on by default. Off: neighbours and their lines are gone and the map is laid out again; the large-map folding counts shown files only. Showing them again restores the layout, keeps the folders the reader opened or closed and fits the map to the window. Large-map folding follows the shown count, except folders the reader opened or closed. A selected file that isn't on the map highlights nothing. A selected unchanged file is hidden too; the selection stays. A click on a file or entity selects it and returns to Review; folder clicks stay. Pan and zoom are kept while switching tabs; if the selection changed since the map was last open, it centres on it.

Only a selection by the reader or from a link switches the map to Base or Head, not the one on load. The legend's "Unchanged" reads "Not changed, shown because it uses or is used by a changed file, directly or through a re-export."

## Link state
`#sel=<id>&view=map&unchanged=hidden&code=diff|base|head&consumer=<path>&state=base|head`. Absent: Review tab, unchanged shown, no code. Unknown values are ignored.

## Keyboard
Tab order: header, summary names, description, tabs, contracts, files, code, consumers, graph. Escape on the Full map returns to Review.

## Readability (from acceptance)
- A contract card or file row is picked by a click anywhere on it.
- Base text is 18 px; secondary text no smaller than 15 px.
- The selected item has its own header: name large, kind and status, path. Consumers, Around it and Code each sit under a rule and a heading.
- Before and after forms over 60 characters put each object member and parameter on its own line; side by side where there is room, else stacked.
- The item's code button reads "Show diff" ("Show file" for an unchanged one); a consumer's reads "Show import".
- Contracts are grouped in a card per file (background only, no border), the file name large and its folder under it.
- Statuses are drawn icons: a framed glyph for new, changed, removed and renamed (the frame keeps the status colour and line style), a solid triangle for breaking. Rows have no frame of their own. This replaces spec 001's text symbols and row borders; every status still has a shape and a text label (constitution 14).

## Visual design (approved, from acceptance)
Mockup: [mockups/visual-design.html](mockups/visual-design.html), layout B. Replaces "Top block" and the Detail layout above where they differ.
- Neutrals (light / dark): background `#FFFFFF` / `#1E2128`, canvas `#F4F5F8` / `#14161B`, separators `#DFE2E8` / `#333844`. A blue accent (`#3B4CCA` / `#9AA8FF`) marks selection, focus and the open tab; the selected state also has a bar and bold text. Status colours stay.
- Header: the summary is chips (breaking, consumers not changed, not tracked, totals). The description opens from a "Description" button.
- List: a card per file; a breaking contract carries a "Breaking" tag instead of the triangle.
- Detail: the item's header stays on top with "Show diff". Left: what changed (lines only one side has are tinted and signed) and code. Right: consumers ("not changed" tagged) and Around it. Under 900 px of detail width: one column.
- Map: opens on the selected item at a readable size, a "Focus" button returns to it, "Fit all" shows everything, and an overview appears when zoomed in.
