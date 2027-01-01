# 04-layout

- The Review and Full map tabs sit in their own row above both columns, so they stay put on either.
- The right column holds today's code pane until chunk 05.
- The selection made on load is not written to the link and does not centre the map (interface-viewer: Selection).
- The map is first drawn when its tab is first opened, then kept, so pan and zoom stay.
- The resizer has one border now: the pane-width code and its tests shrink to match.
- Older browser tests open the Full map tab before using the map; their checks are unchanged, except where the layout they described is gone (three panes, map in the tab order of the first view, no selection on load).
