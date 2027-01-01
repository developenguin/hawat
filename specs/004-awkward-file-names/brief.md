---
status: draft
---
# 004: File names with a newline or a leading quote (short lane)

## Problem
A review of current work stops with an internal error on a new file whose name has a newline or starts with `"`. A file named `"a.txt"` next to `a.txt` silently shows the content of `a.txt`. Names ending in a carriage return are cut the same way. (HAWAT-4)

## Expected result
Every such file is listed under its own name with its own content.

## Scenario
Given untracked files whose names start with a quote, contain a newline or end in a carriage return
When the current work is reviewed
Then each is listed with its own content

## Reproduction
`test/core/working-tree.test.ts`, "names git reads as more than a name": fails with `fatal: line is badly quoted`.
