# 01: Coded names

| Decision | Bounded by |
|---|---|
| New golden model `unreadable-names.json`; existing ones unchanged | Design testing table, CODE-STANDARDS |
| `splitNul` lives in `file-names.ts` next to the decoding both snapshots share | Design: names are turned into coded form where git output is read |
| Current-work tests run on Linux only | Design testing |

## Added after review, at the user's request

Map drag and zoom fix (spec 001 viewer behaviour: drag to pan, wheel to zoom). Zoom now goes towards the pointer, up to 3 screen pixels per drawing unit.
