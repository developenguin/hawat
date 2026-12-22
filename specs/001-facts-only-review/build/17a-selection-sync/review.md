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

Round 2 (reviewer, fresh). Four fixes, two notes.

| # | Finding | Result |
|---|---|---|
| R1 | On a large map the collapsed folder boxes were reached by Tab after the file nodes | Fixed: drawn before the nodes. Browser test on the large map |
| R2 | An entity selected on the map said "Only changes to the contract itself are shown" | Fixed: says "entity" for an entity, "contract" for a contract. Both checked in tests |
| R3 | The look of selected items on the map and the wider tab order have no recorded approval from the user | Open for the user: listed in the PR with screenshots |
| R4 | The pasted-link test did not check centring | Fixed: it checks the node is in the middle |
| R5 | The rule for a visible neighbour exists in two places | Left: both read the same graph; a note in the PR |
| R6 | Selecting a removed or new contract or entity also switches Base/Head, which the design table didn't list | Fixed: row added to the design table |
