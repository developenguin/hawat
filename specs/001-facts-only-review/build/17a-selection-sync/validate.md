# 17a validation

Round 1 (validator, fresh). 19 checks: 13 pass, 3 not built yet (17b), 2 differ from the spec, 1 not proven.

| Check | Result |
|---|---|
| Select contract, file, entity; toggle Base/Head; removed file opens base; new file opens head; selected bar; link format | Pass |
| Neighbour selection | Partly built: name and "Unchanged in this change." now; head content and disabled tabs are 17b |
| Lockfile and binary files, Diff tab opening | 17b |
| Link keeps the map state when nothing is selected | Differed. Fixed: `#state=base` is written and read |
| Tab order | Differed: the design omitted the Legend button, the map's own controls and the folder boxes. Fixed in the design file, and the test checks the order |
| Centring from a click on the map is not tested | Left: the centring code is the same path as the list click, which is tested |
| A file path containing `#` was not centred | Fixed (same as review R5) |
