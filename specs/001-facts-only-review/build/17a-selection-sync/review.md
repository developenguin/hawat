# 17a review

Round 1 (reviewer, fresh). Seven findings; all closed.

| # | Finding | Result |
|---|---|---|
| R1 | A selected entity's bar sat exactly on top of the file's full-height bar, so only the bold name showed which row was selected | Fixed: with an entity selected, the file's bar covers only its header. Browser test checks both bar heights. Screenshot re-taken |
| R2 | A link pasted into an already open review selected but did not centre or open the folders around the file | Fixed: following the link asks for the same centring as a click. Browser test added (large map) |
| R3 | A neighbour was treated as present in both map states, but the map hides one that has no connection in a state | Fixed: a neighbour counts as present where it has an import connection. Unit test added |
| R4 | A link with the wrong state (a removed file with `state=head`) showed the file on the wrong side | Fixed: links go through `select`, which switches the state. Unit and browser tests added |
| R5 | `#` in the id was used to tell a file from an entity, so a file called `c#.md` was not centred | Fixed: the resolved selection is used instead |
| R6 | The look of selected items on the map is design beyond the approved one | Not a code change: listed in the PR for the user, with screenshots; the design file now says the file name is bold too |
| R7 | The map state is dropped from the link when nothing is selected | Fixed (same as the validator's finding below): `#state=base` is kept |
