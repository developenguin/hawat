# 20 log

- Added after the user asked for plain language in everything people read (rule now in Hex `rules/core.md`).
- Rewritten: `README.md`, `plugin/skills/hawat/SKILL.md`, the `--help` text, four error messages (a clone with only part of the history, GitHub tool missing, main branch unknown, review page not built), and the summary `hawat clean` prints ("fetched refs" became "downloaded PR copies"; "exclude entry" became "entry in git's local ignore list").
- Not touched: error messages that were already plain; git and PR terms such as remote, branch, commit and `gh`, which the people using Hawat already know.
- `interface-cli.md` quotes the messages word for word, so its rows (clean summary, GitHub tool missing, only part of the history, review page not built, main branch unknown) were updated to the new wording. "Fetched refs" became "downloaded commits", since a range review downloads commits and no PR is involved. The GitHub tool is called "the GitHub command-line tool (gh)" in all three messages that name it.
- Scenarios only describe messages by meaning, not by their exact words, so none changed. Tests that quoted the old words were updated to the new words; no check was weakened.
- Question for the user: the words on the review page itself (Contracts, Entities, Neighbours, Breaking) are product vocabulary from the spec and its scenarios; renaming them is a design change, so they are unchanged.
- The README now says what the review page shows today (header, legend, lists, map); the code view is still to come.
