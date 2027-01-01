---
status: draft
---
# 005: Review goes blank on selection (short lane)

## Problem
Where the page's address can't be changed (the Claude desktop app's file preview), selecting anything empties the review: `history.replaceState` throws and nothing catches it. (HAWAT-5)

## Expected result
Selecting works; only the link in the address bar stays behind.

## Scenario
Given a place that refuses changes to the address
When the reader selects a file
Then its detail shows and the review stays

## Reproduction
`test/viewer/shell.spec.ts`, "a review whose address can't be changed still works".
