# 001: CLI

## Commands

```
hawat [target] [--no-open]
hawat clean
hawat --help
hawat --version
```

| Target | Meaning |
|---|---|
| none | current work (spec Definitions) |
| `42` or `#42` | PR 42 of the repository `gh` resolves for this clone |
| `https://github.com/<owner>/<repo>/pull/42` | PR 42 of that repository; a remote must point to it; github.com only |
| `<rev>..<rev>` | any two revisions `git rev-parse` accepts (SHAs, branches, tags); a missing side is `HEAD` |
| `<rev>...<rev>` | merge-base of both against the right side (as `git diff a...b`) |

`--no-open`: write the review, do not open a browser.

Runs from any folder inside the repository or one of its linked worktrees.

## Output

On success, stdout gets exactly one line: the review's absolute path. That line and the messages below are the interface. Progress lines on stderr are informative and may change; numbers in them have no thousands separators.

```
$ hawat 42
Resolving PR #42 …
Fetching PR #42 from origin …
Reading 1934 files at a1b2c3d and 1951 files at e4f5a6b …
Comparing 14 changed files …
Writing review …
/home/dev/shop/.hawat/reviews/pr-42-7c41e09a2d3b.html
```

When the browser is skipped for an environment reason, stderr adds `Not opening a browser here (<reason>). Open the file above.` with reason `SSH session`, `container`, `cloud session`, `no display` or, on Windows, `path has a character cmd.exe acts on`. When opening fails, stderr adds `Couldn't open a browser (<opener> <exit code or "not found">). Open the file above.`; the exit code stays 0.

`hawat clean` prints what it removed:

```
$ hawat clean
Removed 3 review files, 4 downloaded commits and the .hawat entry in git's local ignore list.
```

Parts with nothing to remove are left out of the sentence; counts of one use the singular (`1 review file`, `1 downloaded commit`). Nothing at all: `Nothing to clean.` Exit 0 either way.

`hawat --help` prints the command table above, the target table and the exit codes. `hawat --version` prints the package.json version.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | review written, or clean finished |
| 1 | a user-fixable problem (messages below) |
| 2 | invalid arguments |
| 3 | unexpected internal error: `Something went wrong inside Hawat. Report it at https://github.com/developenguin/hawat/issues with the output above.`, after the stack trace |

## Messages (R24)

Each on stderr, then exit 1.

| Situation | Message |
|---|---|
| git not installed | `Hawat needs git. Install it from https://git-scm.com and try again.` |
| git older than 2.30 | `Hawat needs git 2.30 or newer; this is git <version>.` |
| No commits yet | `This repository has no commits yet, so there's nothing to compare.` |
| Merge or rebase conflict in progress (no-target run) | `Resolve the conflict in <path> first, or review commits instead: hawat <base>..<head>` |
| PR not open | `PR #<n> is <merged or closed>. Hawat reviews open PRs; for this one use a range, for example hawat <range>.` with full SHAs: `<merge commit>^1..<merge commit>` when merged (its base branch contains its head), `<base>...<head>` when closed |
| Not in a git repository | `This folder isn't in a git repository. Run hawat inside the repository you want to review.` |
| Revision not found after fetch | `Couldn't find <rev>. Check the name, or fetch it with git fetch.` |
| PR not found | `PR #<n> wasn't found in <owner>/<repo>.` |
| gh has no default repository | `The GitHub command-line tool (gh) doesn't know which repository to use here. Run gh repo set-default, or pass the PR's URL.` |
| Remote refuses fetching by SHA | `<remote> doesn't allow fetching commit <short sha> directly. Fetch a branch that contains it, then try again.` |
| PR URL for a repository no remote points to | `PR <url> belongs to <owner>/<repo>, which none of this clone's remotes point to. Add it as a remote or review it in its own clone.` |
| `gh` not installed | `To review a pull request, Hawat needs the GitHub command-line tool (gh). Install it from https://cli.github.com, or review a range of commits instead: hawat <base>..<head>` |
| `gh` not signed in (`gh pr view` fails and `gh auth status` exits non-zero without a connection error) | `The GitHub command-line tool (gh) isn't signed in. Run gh auth login, or review a range instead: hawat <base>..<head>` |
| `gh` can't reach GitHub (`gh pr view` fails with a connection error) | `Couldn't reach GitHub to look up PR #<n>. Check your connection, or review commits you already have: hawat <base>..<head>` |
| Fetch: remote unreachable (git stderr has `Could not resolve host`, `Connection refused`, `Connection timed out`, `Network is unreachable` or `unable to access`) | `Couldn't reach <remote> to fetch <what>. Check your connection, or review commits you already have: hawat <base>..<head>` |
| Fetch: access denied (`Permission denied`, `Authentication failed`, `error: 403`, `Repository not found`); checked before unreachable | `<remote> refused access while fetching <what>. Check your git credentials for it.` |
| Fetch: any other failure | `Couldn't fetch <what> from <remote>: <first line of git's error>` |
| Fetch: the remote lacks a PR commit | `Couldn't fetch PR #<n> from <remote>: <remote> doesn't have commit <short sha>` (both missing: `<short sha> or <short sha>`) |
| No common history | `<base label> and <head label> share no history, so there's nothing to compare them against.` |
| Shallow clone without the common commit | `This clone only has part of the history, so the commit both sides share isn't here. Run git fetch --unshallow to download the rest, then try again.` |
| File can't be read | `Can't read <path>. Check its permissions and try again.` |
| Viewer not built | `Hawat's review page hasn't been built yet. Run pnpm install in your Hawat clone to build it.` |
| Base branch unknown | `Can't tell which branch is this repository's main one, because <remote>/HEAD isn't set. Run git remote set-head <remote> --auto to set it, or give a range.` |
| Nothing to review | `There are no changes to review between <base label> and <head label>.` |
| Invalid target text (exit 2) | `"<text>" isn't a PR number, github.com PR URL or range. Use hawat 42, hawat <PR URL> or hawat <base>..<head>.` |
| Other invalid arguments (exit 2): unknown option, extra arguments, `clean` with a target | `<problem>. Run hawat --help for usage.` with `<problem>` one of `Unknown option <opt>`, `Too many arguments`, `hawat clean takes no target` |

`<what>` is `PR #<n>` or `commit <short sha>`.
