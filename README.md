# Hawat

**See what a change means, not just which lines moved.**

A diff shows you lines, file by file. It doesn't tell you that a component now needs a new prop, that a function other files use is gone, or how the changed files hang together. In a big pull request, you have to piece that together yourself.

Hawat does that part for you. Point it at a pull request, a range of commits or your unfinished work, and it makes one web page that shows:

- **What breaks.** Changed and removed promises to other code (props, function signatures, types, endpoints, routes, CSS classes), with the breaking ones first.
- **How it fits together.** A map of the changed files, what they import and what imports them.
- **The code.** One click from anything in a list or on the map to its diff, before and after.

![A Hawat review: changed contracts on the left, a map of the files in the middle, the selected component's change on the right](docs/images/review.png)

![The map: changed, new and unchanged files and how they import each other](docs/images/map.png)

## Why use it

- **You get the overview first**, then read only the code you care about.
- **It states facts.** No AI, no guesses: the same change and Hawat version give the same review.
- **It stays on your computer.** The review is a single file that works offline. Nothing is uploaded.
- **It isn't a gate.** Comments and approvals stay where they are, on GitHub.

Hawat reads TypeScript and JavaScript (React included), HTML and CSS. Other files are listed with a plain diff.

## Getting started

You need:

- Node 26 or newer
- pnpm
- git 2.30 or newer
- the GitHub command-line tool (`gh`), signed in, if you want to review pull requests

**1. Install**

```bash
git clone https://github.com/developenguin/hawat.git
cd hawat
pnpm install
pnpm add --global .
```

`pnpm install` also fetches TypeScript, which Hawat uses to follow imports, with the program for your system (Linux, macOS, Windows and others, on the usual processors). You don't install it yourself. Don't pass `--no-optional`: it leaves that program out.

The last command makes `hawat` available in every folder. If pnpm says its global folder isn't in your `PATH`, run `pnpm setup`, open a new terminal and try again.

**2. Make your first review**

In any git repository:

```bash
hawat 42                   # pull request 42
hawat main..my-branch      # the difference between two branches or commits
hawat                      # your current work, committed or not
```

The review opens in your browser. It is saved in `.hawat/` inside the repository, which git ignores without you touching `.gitignore`.

**3. Or ask Claude Code**

Run these once, inside Claude Code:

```
/plugin marketplace add <path to your hawat folder>
/plugin install hawat@hawat
```

Then type `/hawat:hawat 42`, or ask for "a Hawat review of my branch".

### Update

In your `hawat` folder:

```bash
git pull
pnpm install
pnpm run prepare
```

The last command rebuilds the review page; `pnpm install` alone skips it when no dependency changed.

## Commands

| Command | What it does |
|---|---|
| `hawat` | reviews your current work against the repository's main branch |
| `hawat 42`, `hawat <pull request link>` | reviews a pull request |
| `hawat <a>..<b>` | reviews the changes from `<a>` to `<b>` (branches, tags or commits) |
| `hawat <a>...<b>` | reviews the changes on `<b>` since it split off from `<a>` |
| `hawat clean` | removes what Hawat added to the repository |
| `hawat --help` | lists every option, such as `--no-open` |

## Early version: what to expect

Hawat is new. Known limits:

- On a system TypeScript has no program for, Hawat can't review a repository with TypeScript or JavaScript in it.
- Tested on Linux, with Chrome (as Chromium) and Firefox. Not yet tested on macOS, Windows or Safari.
- "Breaking" is judged from the code's shape, not from who uses it. A function nobody calls still counts.
- Imports through a workspace package name don't show on the map.
- A TypeScript or JavaScript file with a syntax error is shown as plain text.
- A review of current work can fail or show the wrong content when a file name contains a newline or starts with `"`.

## Contribute

Read `CLAUDE.md` first. It links to the vision, the rules every change must follow, the project overview, the coding standards and how work is done.

| Command | What it does |
|---|---|
| `pnpm install` | installs the dependencies and builds the code of the review page |
| `pnpm test:setup` | downloads the browsers (Chromium and Firefox) for the browser tests; needed once |
| `pnpm check` | runs every check: code style, types, tests of the code, and tests of the review page in a browser |
| `pnpm check:fast` | runs only the code style checks |
| `pnpm format` | fixes the formatting |

## Licence

MIT.
