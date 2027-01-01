# 04-layout

- The Review and Full map tabs sit in their own row above both columns, so they stay put on either.
- The right column holds today's code pane until chunk 05.
- The selection made on load is not written to the link and does not centre the map (interface-viewer: Selection).
- The map is first drawn when its tab is first opened, then kept, so pan and zoom stay.
- The resizer has one border now: the pane-width code and its tests shrink to match.
- Older browser tests open the Full map tab before using the map; their checks are unchanged, except where the layout they described is gone (three panes, map in the tab order of the first view, no selection on load).

## Review and validation, round 1

- Fixed: the automatic pick moved the map after a link change; untested order and folding limit; a dead style; the legend's "Unchanged" text (interface-viewer: Full map).
- Chunk 05: keep the code view chosen on the automatic pick in the link.
