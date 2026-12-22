# Hawat

Review a PR, a commit range or your current work as a map of contracts and relationships, with drill-down to the code. Local-first: reviews are static HTML files in your repository's `.hawat/` folder, git-ignored without touching your `.gitignore`.

Early development: the viewer shows the header and legend; the panes fill in over the next chunks.

## Install

Needs Node 26 or newer, pnpm, git 2.30 or newer, and the GitHub CLI (`gh`) for PR targets.

```bash
git clone https://github.com/developenguin/hawat.git
cd hawat
pnpm install
pnpm link --global
```

In Claude Code, add the plugin from your clone:

```
/plugin marketplace add <path to the clone>
/plugin install hawat@hawat
```

## Use

In Claude Code: `/hawat:hawat 42`, `/hawat:hawat main..my-branch`, `/hawat:hawat clean`, or ask for a Hawat review in your own words.

In a terminal:

| Command | Reviews |
|---|---|
| `hawat` | your current work against the base branch |
| `hawat 42` or `hawat https://github.com/<owner>/<repo>/pull/42` | PR 42 |
| `hawat <rev>..<rev>` | two revisions |
| `hawat <rev>...<rev>` | the merge-base of both against the right side |
| `hawat clean` | removes what Hawat added: reviews, fetched refs, the exclude entry |

`--no-open` writes the review without opening a browser. `hawat --help` lists everything.

## Contribute

Read `CLAUDE.md` first: it points to the vision, constitution, project and code standards documents.

| Command | Does |
|---|---|
| `pnpm install` | install dependencies and build the viewer bundle |
| `pnpm check` | lint, format check, types, unit and integration tests, viewer tests |
| `pnpm test:setup` | download Playwright's Chromium and Firefox (once) |
| `pnpm check:fast` | lint and format check |
| `pnpm format` | apply formatting |

## Licence

MIT.
