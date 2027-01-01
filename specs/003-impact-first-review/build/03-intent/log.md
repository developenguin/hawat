# 03-intent

- Description headings draw two levels down: the page keeps one first heading.
- Summary names are plain text; chunk 04 makes them select the item (build plan).
- Bundled `@ungap/structured-clone` (ISC) added to `THIRD-PARTY-NOTICES.md`.
- git on the build machine went from 2.43 to 2.53, which sets `origin/HEAD` on fetch: one current-work test now removes it itself.
- Size: review file 3.40 MB for 100 changed files (was 3.23 MB), 3.2 s.

## Review and validation, round 1

- Fixed: comments cut by a blank line inside an HTML block; an empty description area for an image without alternative text; footnotes showing internal addresses; "Show all" with nothing hidden; two kinds of one name; a test that the top block comes first.
- The commit had landed off its branch (a stash was left checked out while checking a test); recommitted on the branch before anything was pushed.
