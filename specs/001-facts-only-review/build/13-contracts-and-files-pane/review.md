# 13 review

| Finding | Result |
|---|---|
| R1: design additions in the Files list (collapsible folders, merge, "Content not included" note) | Note removed from rows (the design puts it in the code pane). Collapsible folders and the merge follow the mockup (`▸ src/cart/  5`); open all at the start; flagged for the visual check |
| R2: UTF-16 order instead of UTF-8 bytes | Fixed: `compare.ts` |
| R3: `Row` status typed `string` | Fixed: `MarkerId` union |
| R4: test named "every status" has no rename | Renamed the test; renamed files are covered on the map in chunk 14 |

Review focus: [src/viewer/files-list.tsx](../../../../src/viewer/files-list.tsx) folder behaviour; fixture counts in `test/viewer/lists.spec.ts`.
