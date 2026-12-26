---
status: approved
---
# 002: Files whose names aren't valid UTF-8

## Problem

A file name is a string of bytes. Most are valid UTF-8 (the usual text encoding); some are not, for example a Latin-1 `café.txt`. Today a current-work review leaves such a file out, new or edited, and can report "no changes" (breaks spec 001 R17). Range and PR reviews keep it but show `caf�.txt`, and two different names can end up the same.

## Definitions

- **Unreadable name:** a path containing bytes that are not valid UTF-8.
- **Coded name:** how Hawat shows an unreadable name. Each byte that is not part of valid UTF-8 becomes `\x` and two uppercase hex digits (`caf\xE9.txt`); valid characters stay as they are.

## Requirements

- R1: A file with an unreadable name is reviewed like any other file, in current-work, range and PR reviews: same status (new, changed, removed, renamed), same content, and, for a supported file, the same structure, contracts and import connections from it. This also holds when the unreadable bytes are in a folder name.
- R2: Everywhere Hawat names such a file (map, lists, drill-down, messages), it shows the coded name.
- R3: Two different paths never show under the same name. Where needed for this, every literal backslash is shown doubled: in a coded name, and in a valid name that contains `\x` followed by two hex digits. All other valid names show exactly as they are.
- R4: Reviews of changes without such names are unchanged: same change model and fingerprint.

## Out of scope

- Choosing or guessing the name's original encoding (showing `café.txt`).
- Branch names, commit messages and file contents that aren't valid UTF-8.
- Imports that point to a file with an unreadable name: an import is text, so it cannot spell the bytes.

## Scenarios

### R1
- Given a new untracked file named Latin-1 `café.txt`, when the current work is reviewed, then the review lists `caf\xE9.txt` as new with its content.
- Given a tracked file with an unreadable name is edited, when the current work is reviewed, then it is listed as changed with both versions.
- Given such a file is deleted, when the current work is reviewed, then it is listed as removed.
- Given a range that adds such a file, when it is reviewed, then it is listed as new with its content.
- Given a new `.ts` file in a folder with an unreadable name, when reviewed, then its entities show.

### R2
- Given such a file cannot be read, when reviewed, then the message names it by its coded name.

### R3
- Given files Latin-1 `é.txt` and `è.txt`, when reviewed, then they are listed as `\xE9.txt` and `\xE8.txt`.
- Given an unreadable `é.txt` and a valid file literally named `\xE9.txt`, when reviewed, then they are listed as `\xE9.txt` and `\\xE9.txt`.

### R4
- Given a change with only valid names, when reviewed, then the change model matches the one before this change.
