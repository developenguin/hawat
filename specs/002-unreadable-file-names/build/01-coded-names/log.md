# 01: Coded names

| Decision | Bounded by |
|---|---|
| New golden model `unreadable-names.json`; existing ones unchanged | Design testing table, CODE-STANDARDS |
| `splitNul` lives in `file-names.ts` next to the decoding both snapshots share | Design: names are turned into coded form where git output is read |
| Current-work tests run on Linux only | Design testing |

## Added after review, at the user's request

Map drag and zoom fix (spec 001 viewer behaviour: drag to pan, wheel to zoom). Choices made while fixing it, to be confirmed by the user:

- Zoom goes towards the pointer.
- It stops at 3 screen pixels per drawing unit.
- A zoomed map keeps its size when folders open or close; one that wasn't zoomed is fitted again.

## Open after three review rounds (not pushed)

- Closing a folder on a dragged, unzoomed map can move it out of view.
- Question to the user: should a zoomed map keep its zoom when folders open or close, or be fitted again?
- The test for refitting and zooming out passes even with those broken.
