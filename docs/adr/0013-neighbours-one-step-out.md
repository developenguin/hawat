# 0013: Neighbours are one step out

Status: accepted

## Context

The map shows every changed file and the files next to them (R13). How far "next to" reaches decides how big a review gets: each extra step multiplies the files, and a neighbour's full content is inlined in the review file (R21). A shared helper file imported by half the project would pull in half the project.

## Decision

- A neighbour is a file with an import, link or `@import` directly to or from a changed file, in either version. Nothing further out is shown.
- A file two steps away appears only when something changes it or sits between it and a changed file.

## Consequences

- Map size and review file size grow with the change, not with the project.
- A change to a deep file does not show the pages that use it indirectly. Hawat shows direct connections only; it does not trace every effect of a change.
- The scenario "CSS and HTML connections" starts from a changed `styles/main.css`, so that the page that links it and the stylesheet it imports are both one step away.

Amended by [0016](0016-consumers-from-import-names.md): consumers behind a re-export are in the review, off the map.
