---
status: approved
---
# 003: A review that shows impact first

## Problem

An engineer opening a review wants to know why a change was made, what changed and what it affects. Today's review opens on a map of every changed file and its neighbours. On PR #35 that is 53 boxes and 123 lines, which answers none of those, and its two side lists (contracts, files) look alike.

## Definitions

Terms from spec 001 apply. "User" means a person; code that depends on other code is a consumer. In addition:

- **Item:** a changed contract, or a changed file.
- **Consumer of an item:** a file in the repository that imports that exact name (for a contract) or that file (for a file), directly or through re-exports. A file that imports everything from a module (`import * as`) counts as a consumer of each of its names.
- **Changed consumer:** a consumer that is itself changed in this change.

## Requirements

- R1: The review opens on the intent: for a PR, its title, with its description behind a "Description" button, formatted, without comments or images, loading nothing. A range or current-work review shows none.
- R2: Under the title, a risk summary: how many breaking changes there are, and how many of those have consumers that were not changed. With none, it says so.
- R3: Then what changed: contracts first, breaking ones at the top, then files. Contracts and files are told apart by more than their heading.
- R4: On a large change the reader sees breaking changes without scrolling past safe ones: non-breaking contracts and files start folded when there are more than 20 of them.
- R5: Selecting an item lists its consumers, each marked changed or not, consumers that were not changed first. With no consumers it says none were found in this repository. For contracts whose consumers are not tracked (endpoints, routes, HTML, CSS) it says so, never "none".
- R6: With that list, a small graph of the selected item: its consumers and what its file imports, one step each way.
- R7: Code is shown only when the reader opens it from an item or a consumer.
- R8: The full map of spec 001 stays available on every review, opened by the reader.
- R12: On the full map the reader can hide and show unchanged files. They show by default.
- R9: A parameter of an exported function, class method or constructor whose type only gains alternatives (`string` to `string | Buffer`) is not breaking. Members of types and interfaces keep spec 001's rules, because code that implements or reads them can still break.
- R10: Every changed file can be reached from the first screen (spec 001 R17).
- R11: The review stays deterministic. The PR description is one of its inputs: a changed description gives a different fingerprint.

## Out of scope

- AI summaries or grouping by intent.
- How far a change reaches (commands, pages, endpoints).
- Which tests use an item.
- Intent from commit messages or specs.

## Scenarios

### R1
- Given a PR with a title and description, when reviewed, then the title shows first and the description opens from it, formatted.
- Given a description with an image link, when the review is opened, then nothing is loaded from the network.
- Given a range, when reviewed, then no intent section shows and the risk summary comes first.

### R2
- Given one breaking change whose consumers were all changed, then the summary says 1 breaking, 0 with consumers not changed.
- Given no breaking change, then the summary says there are none.

### R3
- Given changed contracts and files, then breaking contracts come first and contracts look different from files.

### R4
- Given 25 non-breaking items and one breaking contract, then the breaking one shows and the rest are folded.

### R5
- Given an exported function changed, with one consumer changed and one not, then both are listed, the unchanged one first.
- Given a file that imports another name from the same module, then it is not listed as a consumer.
- Given a name re-exported through an index file, then the final importer is listed.
- Given a changed CSS class, then the review says its consumers are not tracked.
- Given a changed exported function that nothing imports, when selected, then the review says none were found in this repository.
- Given a file that imports everything from a changed module, then it is listed for each of its contracts.
- Given a changed stylesheet linked by a page, when the file is selected, then the page is listed.

### R6
- Given a selected contract, then the graph shows only its consumers and what its file imports.

### R7
- Given a selected item, then no code shows until the reader opens it.

### R8
- Given any review, when the reader opens the full map, then it shows as in spec 001.

### R12
- Given the full map, when the reader hides unchanged files, then only changed files and the connections between them show.
- Given they are hidden, when the reader shows them, then the map has the same layout and open folders as before, fitted to the window.

### R9
- Given an exported function's parameter changes from `string` to `string | Buffer`, then it is not breaking.
- Given an exported interface member changes the same way, then it is breaking.
- Given a parameter changes from `string | Buffer` to `string`, then it is breaking.
- Given an exported class method's parameter changes from `string` to `string | Buffer`, then it is not breaking.

### R10
- Given a change with a changed image and lockfile, then both are reachable.

### R11
- Given the same PR with an edited description, then the fingerprint differs.
