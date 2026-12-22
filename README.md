# Hawat

Hawat helps you review a pull request, a range of commits or your own unfinished work. It shows what the change means rather than a wall of changed lines: which promises the code makes to other code have changed (such as what a function accepts or returns), how the files connect, and it lets you click through to the actual code.

Everything stays on your computer. Each review is a single web page saved in a `.hawat/` folder inside your repository. Git ignores that folder, and your `.gitignore` file stays unchanged.

Hawat is in early development. The review page shows a header, a legend, lists of changed contracts and files, and a map of the changed files. The view of the code itself is still to come.

## Install

You need Node 26 or newer, pnpm, git 2.30 or newer, and the GitHub command-line tool (`gh`) if you want to review pull requests by number.

```bash
git clone https://github.com/developenguin/hawat.git
cd hawat
pnpm install
pnpm link --global
```

The last command makes the `hawat` command available in every folder.

To use Hawat from Claude Code, add the plugin from your copy of the code:

```
/plugin marketplace add <path to the clone>
/plugin install hawat@hawat
```

## Use

In Claude Code, type `/hawat:hawat 42`, `/hawat:hawat main..my-branch` or `/hawat:hawat clean`, or ask for a Hawat review in your own words.

In a terminal:

| Command | What it reviews |
|---|---|
| `hawat` | your current work, compared with the branch it will merge into |
| `hawat 42` or `hawat https://github.com/<owner>/<repo>/pull/42` | pull request 42 |
| `hawat <a>..<b>` | the changes from `<a>` to `<b>`; each can be a branch, tag or commit |
| `hawat <a>...<b>` | the changes on `<b>` since it split off from `<a>` |
| `hawat clean` | removes everything Hawat added: saved reviews, downloaded copies of pull requests, and its entry in git's local ignore list |

`--no-open` makes the review without opening a browser. `hawat --help` lists every option.

## Contribute

Read `CLAUDE.md` first. It links to the vision, the rules that never change, the project overview and the coding standards.

| Command | What it does |
|---|---|
| `pnpm install` | installs the dependencies and builds the code of the review page |
| `pnpm check` | runs every check: code style, types, tests of the code, and tests of the review page in a browser |
| `pnpm test:setup` | downloads the browsers (Chromium and Firefox) for those browser tests; needed once |
| `pnpm check:fast` | runs only the code style checks |
| `pnpm format` | fixes the formatting |

## Licence

MIT.
