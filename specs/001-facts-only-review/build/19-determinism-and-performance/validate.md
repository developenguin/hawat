# 19 validate (chunk and whole feature)

## Round 1
| Finding | Outcome |
|---|---|
| Renamed file without a breaking mark on the map | Fixed, with a test |
| Removed or new contract doesn't switch the map state | Fixed, with a test |
| A current-work file whose name isn't UTF-8 is missing from the review (R17) | Not fixed here: to be a separate spec (user, 2026-12-23) |
| Command-line cases ran once | Fixed: they run twice; the design row about the varied run is reworded (R5 in review.md) |
| Language variation proved nothing | Fixed |
| README out of date | Fixed |
| Performance fixture comment wrong | Fixed: the change now covers every kind of file |

Not proven here, left for acceptance: the five `@wip @acceptance` scenarios, Safari, a second operating system, 30 s on the 4-core laptop.

## Round 2
All fixes are met. Still open: file names that aren't UTF-8 (separate spec).

## Round 3
| Finding | Outcome |
|---|---|
| A cut-off file shows a blank page although the interface promised the message | The interface names the exception |
| No test for broken compressed data or for the full text | Added |

## Round 4
Nothing differs from interface-viewer.md. Not proven: the quote's wording against the novel, and the blank page for a cut-off file.
