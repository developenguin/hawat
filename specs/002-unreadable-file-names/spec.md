---
status: approved
---
# 002: Files whose names aren't valid UTF-8

## Problem

A file name is a string of bytes. Most are valid UTF-8 (the usual text encoding); some are not, for example a Latin-1 `café.txt`. Today a current-work review leaves such a file out, new or edited, and can report "no changes" (breaks spec 001 R17). Range and PR reviews keep it but show `caf�.txt`, and two different names can end up the same.

## Definitions

- **Unreadable name:** a path containing bytes that are not valid UTF-8.
- **Coded name:** how Hawat shows an unreadable name. Each byte that is not part of valid UTF-8 becomes `\x` and two uppercase hex digits (`caf\xE9.txt`); backslashes are doubled (R3); every other character stays. Each folder and file name in a path is coded on its own.

## Requirements

- R1: A file with an unreadable name is reviewed like any other file, in current-work, range and PR reviews: same status (new, changed, removed, renamed), same content, and, for a supported file, the same structure, contracts and import connections from it. This also holds when the unreadable bytes are in a folder name.
- R2: Everywhere Hawat names such a file (map, lists, drill-down, messages it writes itself), it shows the coded name. Error text passed on from git or the system is shown as it arrives.
- R3: Two different paths never show under the same name. Where needed for this, every literal backslash is shown doubled: in a coded name, and in a valid name that contains `\x` followed by two hex digits. All other valid names show exactly as they are.
- R4: Reviews of changes are otherwise unchanged: a change with no unreadable name, no valid name that R3 doubles and no link to an unreadable name (files shown only as neighbours of a changed file count too) gives the same change model and fingerprint as before, apart from Hawat's version and build hash.
- R5: A link (symlink) to an unreadable name is treated the same in current-work reviews as in range reviews: not listed as changed when it hasn't changed, and its target, not being UTF-8 text, is not shown.

## Out of scope

- Choosing or guessing the name's original encoding (showing `café.txt`).
- Branch names, commit messages and file contents that aren't valid UTF-8.
- Imports whose own text would have to spell unreadable bytes. Hawat draws no connection for them: text that reads like a coded name means those characters, not the bytes. Imports within an unreadable folder, such as `./b.ts` next to the importing file, do connect (R1).
- A current-work review of a name that also contains a newline or starts with `"`: an existing limit of how Hawat asks git about files.
- tsconfig and jsconfig wildcards (`*`, `?`) see an unreadable name as its coded characters, not its bytes.
- A repository that itself sits in a folder with an unreadable name: R1 covers paths inside the repository.

## Scenarios

### R1
- Given a new untracked file named Latin-1 `café.txt`, when the current work is reviewed, then the review lists `caf\xE9.txt` as new with its content.
- Given a tracked file with an unreadable name is edited, when the current work is reviewed, then it is listed as changed with both versions.
- Given such a file is deleted, when the current work is reviewed, then it is listed as removed.
- Given a range that adds such a file, when it is reviewed, then it is listed as new with its content.
- Given a new `.ts` file in a folder with an unreadable name, when reviewed, then its entities show.
- Given two new `.ts` files in such a folder and one imports the other with `./`, when reviewed, then they are connected and their contracts are listed.
- Given such a file is renamed without edits, when reviewed, then it is listed as renamed.
- Given an import written as `'./caf\xE9.ts'` next to a Latin-1 `café.ts`, when reviewed, then they are not connected.

A PR review reads names the same way as a range review, so the range scenarios cover it.

### R2
- Given such a file cannot be read, when reviewed, then the message names it by its coded name.
- Given such a file has an unresolved merge conflict, when reviewed, then the message names it by its coded name.

The viewer shows paths as the change model has them, so model-level checks cover the map, lists and drill-down.

### R3
- Given files Latin-1 `é.txt` and `è.txt`, when reviewed, then they are listed as `\xE9.txt` and `\xE8.txt`.
- Given an unreadable `é.txt` and a valid file literally named `\xE9.txt`, when reviewed, then they are listed as `\xE9.txt` and `\\xE9.txt`.

### R4
- Given a change with only ordinary names, when reviewed, then the change model matches the one before this change.

### R4
- Given an unchanged neighbour with an unreadable name, when the importing file is reviewed, then the neighbour shows its coded name.

### R5
- Given a new link to a file with an unreadable name, when reviewed as current work or as a range, then it is listed without its target.
- Given an unchanged committed link to a file with an unreadable name, when the current work is reviewed, then the link is not listed as changed.
