# 001: Viewer

The review file's user interface. Layout A from shaping: three panes, everything in view, selection synced across panes.

## Layout

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ #42 Move cart pricing to currency-aware API   a1b2c3d → e4f5a6b   [Local]    │
│ fp 7c41e09a2d3b                                                   [Legend]   │
├────────────────────┬──────────────────────────────────┬──────────────────────┤
│ Contracts · 6      │ [Base] [Head]          [Fit]     │ [Diff] [Base] [Head] │
│ ⚠ Breaking · 3     │  ┌ src/cart/ ─────────┐          │ CartRow              │
│   − formatPrice    │  │ + cart.tsx          │◄── checkout.ts               │
│   ~ CartRow        │  │ ~ pricing.ts        │          │  + currency,         │
│   − GET /api/cart  │  └─────────────────────┘          │  − formatPrice(…)    │
│ Other · 3          │  ┌ src/api/ ──────────┐          │  + formatCurrency(…) │
│   + formatCurrency │  │ ~ routes.ts         │          │                      │
│ Files · 14         │  └─────────────────────┘          │ Props before → after │
│ ▸ src/cart/  5     │                                    │                      │
│   pnpm-lock.yaml   │                                    │                      │
│   +812 −40         │                                    │                      │
└────────────────────┴──────────────────────────────────┴──────────────────────┘
```

- **Header**: PR number, title and link (PR targets); base → head short SHAs with labels; `Local · uncommitted work` badge (local targets); fingerprint; Legend button.
- **Left pane, Contracts**: a Breaking group, then an Other changes group; inside each group, contracts are grouped by file (R18), files sorted by path. Each row: status symbol, name, kind. Empty state: "No contracts changed".
- **Left pane, Files**: folder tree of changed files with counts; lockfiles and binaries in place, with `+a −r` for lockfiles; unparseable files with note "Couldn't be parsed; shown as text"; files with a model `note` show it ("line endings or byte order mark only", "mode 100644 → 100755").
- **Center, Change map**: nested folder boxes; a folder with a single subfolder and no files merges into it (`src/cart/` rather than `src/` › `cart/`). Files are nodes inside their folder, entities are rows inside changed supported files, import edges are arrows (importer → imported). Base/Head toggle (default Head). Fit button. Pan by dragging, zoom with the wheel or a trackpad pinch, towards the pointer and up to 3 screen pixels per drawing unit; a zoomed map keeps its size when folders open or close, and one that isn't zoomed is fitted again; no touch gestures.
- **Right pane, Code**: tabs Diff, Base, Head for the selection. Diff shows hunks with 3 context lines; collapsed gaps expand on click. For an entity or contract, Diff shows the file's hunks clipped to its base and head line ranges, the rest collapsed. Changes just outside those ranges stay in the collapsed part (the gap says how many lines changed) and open on a click; a selection whose own lines have no change shows the whole diff. Base/Head show the full file with the selection's lines highlighted (a grey band, `--marked-band` in the palette and checked for text contrast, and the same 6 px solid bar as a selected row, so it doesn't depend on colour) and scrolled into view. A contract selection also shows `before → after` and its breaking reasons.

A review whose data can't be unpacked (damaged, or a browser without `DecompressionStream`) shows only "This review can't be opened", that the file may be damaged or the browser too old, to try a current Chrome or Firefox or make the review again, the error as the browser gives it, and a line from Thufir Hawat. A file cut off partway stays blank: the viewer's script follows the data, so nothing runs.

## Interactions

| Action | Result |
|---|---|
| Select contract | Its file and entity highlight on the map; code pane shows the entity diff |
| Select file (list or map) | Map centres on it; code pane shows the file diff |
| Select entity on map | Code pane shows the entity diff |
| Select neighbour | Code pane shows its head content only (Diff and Base disabled with "Unchanged in this change") |
| Select lockfile or binary file | Code pane shows status (and `+a −r` for lockfiles) with "Content not included in the review"; tabs disabled |
| Toggle Base/Head | Map shows that state's files and edges; positions don't move; selection kept if present in that state |
| Legend | Opens a panel explaining each marker |
| Select a removed file while on Head | Map switches to Base |
| Select a new file while on Base | Map switches to Head |
| Select a contract or entity that is removed (or new) while on Head (or Base) | Map switches to Base (or Head), as for files |

The selected list row has a solid 6 px bar in the text colour in place of its left status border (the other three sides still show the status), a bold name and the page background. A selected file or neighbour on the map gets the same bar on its left edge and a bold name. When an entity (or a contract's entity) is selected, the bar covers only the file's header, and the entity's own row gets the bar and a bold name, so the row stands out.

Selecting a file, list row or map node opens the Diff tab; for a removed file it shows every line as removed.

The tabs look like the Base/Head buttons above the map: the open one is bold with a dark border. A tab that can't open is dimmed and says why in its tooltip ("Not in the base" for a new file, "Not in the head" for a removed one, "Unchanged in this change", "Content not included in the review"); a neighbour also shows "Unchanged in this change." under the tabs. The tabs stay pinned at the top of the pane while the file scrolls. Switching Base/Head on the map keeps the tab. If the tab in a link can't open for the selection, the first one that can is shown (Diff, then Head, then Base).

Selection is stored in the URL hash (`#sel=<id>&state=head&tab=diff`, each value `encodeURIComponent`-encoded; `<id>` is a changed file's path, a contract id, an entity id or a neighbour's path), so a link to a file plus hash reopens the same view. Unknown ids are ignored.

Entity rows: a file node shows the rows present in the selected state; its height is fixed on the union of both states, so positions don't move (R15).

Layout: dagre, left to right (importer left of imported), 24 px between nodes, 64 px between ranks; file nodes 160–280 px wide by label, 32 px header plus 20 px per entity row; folder boxes are dagre compound nodes with 12 px padding.

Large maps: when changed files plus neighbours exceed 150, every folder box starts collapsed into one node showing its changed-file count (all changed files in it, independent of the Base/Head toggle); a click expands that folder one level, and clicking an expanded folder's header collapses it again. Edges to and from hidden files merge onto the collapsed folder node, one edge per connected node. Changed files never disappear: a collapsed folder lists them in its tooltip and the Files list always shows all. Selecting a file inside a collapsed folder expands the folders on its path.

## Markers (Constitution 14)

There is one design for everyone, with no accessibility modes (Constitution 14). Every status has a symbol, a line style and a text label. Colour is a fourth, redundant signal, and it is chosen so it still works with no colour vision at all: the three coloured statuses differ in lightness.

| Status | Symbol | Map node | Label | Colour light / dark (L*) |
|---|---|---|---|---|
| Breaking | `⚠` | thick 3px outer ring | "Breaking" | near-black `#1A1A1A` (9) / near-white `#F2F2F2` (95) |
| New | `+` | solid 2px border | "New" | dark blue `#0A4F8F` (33) / light blue `#6CB6E6` (71) |
| Changed | `~` | dashed 2px border | "Changed" | orange `#CC7000` (57) / dark orange `#A86A00` (50) |
| Removed | `−` | dotted 2px border, struck-through name | "Removed" | faint grey `#C4C4C4` (79) / `#404040` (27) |
| Renamed | `→` | solid 1px border, `old → new` name | "Renamed" | faint grey |
| Unchanged neighbour | none | 1px border, secondary text | "Unchanged" | faint grey |
| Local | `◐` | — | "Local · uncommitted work" | secondary text colour |

Neutral palette (light / dark): background `#FFFFFF` / `#1F1F1F`; pane and code background `#F7F7F7` / `#262626`; text `#1A1A1A` / `#F2F2F2`; secondary text `#5E5E5E` / `#ABABAB`; pane separators `#D1D1D1` / `#444444`. Faint grey marks neutral statuses so they recede; their meaning is carried by symbol and label (Constitution 14).

Status colours are used only on borders, rings and bars. Status symbols, labels and all text use the text colour. Map nodes and list rows show their symbol and a visible label; diff lines show their symbol, with the status in their accessible name. Unchanged neighbours show the visible label "Unchanged" and no symbol. Breaking contract rows show `⚠` and their status symbol, under a "⚠ Breaking" group header.

Diff layout: unified, with base and head line-number columns, then the gutter; long lines don't wrap (horizontal scroll).

Diff lines: `+`/`−` in a gutter column, plus a left bar (solid new-colour bar for added, dotted changed-colour bar for removed) and a tint: the bar's colour at 10% (light) / 12% (dark) over the code background (added `#DFE6ED` / `#2E373D`, removed `#F3EADE` / `#362E21`). Removed lines are not struck through, so they stay readable.

Rules, checked by tests against both the background and the pane background, in both modes:

- Text contrast ≥ 4.5:1, also for text and syntax colours on both diff tints; breaking, new and changed ≥ 3:1. Faint grey and pane separators are exempt (meaning carried by symbol and label, or decorative).
- Faint grey differs by ≥ 20 L* from breaking, new and changed.
- Breaking, new and changed differ pairwise by ≥ 20 in CIE L* (distinguishable with no colour vision).
- Breaking, new and changed differ pairwise by CIEDE2000 ΔE ≥ 20 under simulated protanopia, deuteranopia and tritanopia (Machado 2009, severity 1.0, applied in linear RGB).
- Each map node, list row and diff line exposes its status as text (visible label or accessible name).

## Legend

The Legend panel lists each marker with its symbol, line sample and this text:

| Marker | Text |
|---|---|
| Breaking | "A contract other code may depend on was removed or changed incompatibly." |
| New | "Added in this change." |
| Changed | "Exists on both sides and differs." |
| Removed | "Deleted in this change." |
| Renamed | "Moved or renamed with identical content." |
| Unchanged | "Not changed, shown because it imports or is imported by a changed file." |
| Local | "Includes uncommitted work. Others can't reproduce this review from commit SHAs." |
| Fingerprint | "Reviews with the same fingerprint have identical content." |

## Visual

- Light and dark follow `prefers-color-scheme`.
- Base font size 16px.
- UI text: `system-ui`. Code (code pane, diff lines, entity rows, contract forms, fingerprint): JetBrains Mono 400 and 700, Latin subset, inlined as WOFF2 from `@fontsource/jetbrains-mono`; other characters fall back to `ui-monospace`.
- The review file carries the font's SIL OFL 1.1 notice in a comment next to the inlined font.
- Syntax colours: seven categories, each ≥ 4.5:1 on the code background; never used for status, and code keeps its meaning without them.

  | Category | Tree-sitter captures (prefix match) | Light | Dark |
  |---|---|---|---|
  | keyword | `keyword`, `conditional`, `repeat`, `include`, `exception`, `storageclass` | `#7A2E8C` | `#D7A6E3` |
  | string | `string`, `character`, `escape` | `#2D6A2D` | `#9BD39B` |
  | comment | `comment` | `#595959` | `#9E9E9E` |
  | type | `type`, `constructor`, `tag`, `attribute` | `#00637A` | `#8BD3E6` |
  | function | `function`, `method` | `#8A4B00` | `#F0B66B` |
  | number | `number`, `boolean`, `constant` | `#A3333D` | `#F2A0A8` |
  | punctuation | `punctuation`, `operator`, `delimiter` | `#595959` | text secondary |

  Other captures render in the text colour.
- Minimum pane widths 220 / 360 / 320 px; panes resize by dragging their borders with the mouse (the border is a thin strip that darkens on hover and keyboard focus; with the keyboard, the left and right arrows move a focused border by 16 px). The widths are not remembered after a reload; a window that shrinks takes space from the right pane first, then the left, and the dragged widths come back when it grows again. Below 1000 px window width, the code pane stacks under the map.

## Accessibility (best effort, CODE-STANDARDS)

- Lists and tabs are keyboard-operable with visible focus.
- Tab order: the Legend button in the header, contracts, files, the map's own controls (Base, Head, Fit, folder boxes), map nodes (changed files in Files-list order, each followed by its entity rows, then neighbours by path), code tabs. Enter selects. Chunk 17 has one Playwright test for this order; the rest is best effort.

## Visual check pending

These are proposals, shown in [mockups/visuals.html](mockups/visuals.html) where possible: layout spacing, folder collapse and merged edges, diff layout and tints, and the faint grey. The user checks them visually during acceptance of chunks 12, 14, 15 and 16; changes go back into this file.
