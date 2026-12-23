---
status: approved
---

# 001: Facts-only review of one change

## Problem

Engineers review large, often LLM-written changes while building their own work. GitHub shows those changes as line diffs in alphabetical file order, which hides what changed structurally: which modules and components are new, how they depend on each other, and which public contracts changed. Reviewers either read every line or lose the overview.

This spec delivers Hawat's deterministic core end to end: one change in, one self-contained interactive review out, started from Claude Code. No AI. Later specs add AI annotations, sets of PRs, intent sources and noise folding on top of the same facts.

## Definitions

- **Change:** the difference between a base and a head state of one repository.
- **Target:** what the user points Hawat at: a GitHub PR (number or URL), a SHA range (`<base>..<head>`), or nothing (the current work).
- **Base branch:** the remote's default branch (for example `origin/master`).
- **Current work:** the commits on the current branch since its last common commit with the base branch, plus staged, unstaged and untracked files that git does not ignore. On the base branch itself, or with a detached `HEAD`, the comparison point is `HEAD` and only uncommitted changes count.
- **Supported file:** a `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.html` or `.css` file. Every other file is an **other file**.
- **Lockfile:** `pnpm-lock.yaml`, `package-lock.json`, `npm-shrinkwrap.json`, `yarn.lock`, `bun.lock` or `bun.lockb`.
- **Contract:** something other code can depend on:
  - TS/JS: an exported function, class, constant, object, namespace, type or interface (named or default export), with its signature or shape. An exported React component, with its props.
  - Server endpoints: router-style registrations with a literal path, such as Hono's or Express's `app.get('/path', …)`, identified by method and path.
  - Client API endpoints: RTK Query endpoints defined in `createApi`, identified by name, with their kind (query or mutation) and, when literal, their request path.
  - UI routes: React Router routes with a literal path, defined as `<Route path>` elements or route objects, identified by path.
  - HTML: element ids, and `name` attributes of form fields.
  - CSS: class and id selectors, custom properties (`--name`), and `@keyframes` names.
- **Breaking contract change:** a contract removed, or changed so existing users may fail:
  - TS/JS: export removed; parameter removed; required parameter added; parameter, return or member type changed; interface or type member removed or made required; component prop removed or new required prop added.
  - Endpoints and routes: server endpoint removed or its method or path changed; RTK Query endpoint removed, renamed or its kind changed; React Router route removed or its path changed.
  - HTML/CSS: id, `name`, selector, custom property or keyframes name removed.
  - A rename counts as a removal plus an addition.
- **Fingerprint:** a short identifier derived from everything that determines the review's content.

## Requirements

### Starting a review

- R1: In Claude Code, the user starts a review with `/hawat:hawat` followed by an optional target, or by asking for a Hawat review of a target in their own words. Hawat generates the review, opens it in the default browser and reports its file path. When it runs where it cannot open a browser on the user's screen (for example over SSH, in a container or in a cloud session), it reports the path only.
- R2: The same review can be started from a terminal with `hawat` followed by an optional target, with the same result as R1.
- R3: A GitHub PR target reviews the last common commit of the PR's base branch and head (as GitHub's "Files changed" does) against its head commit. A SHA range reviews `<base>` against `<head>`. No target reviews the current work against its comparison point (see Definitions).
- R4: When the commits of a target are not in the local clone, Hawat fetches them from the remote and continues.
- R5: Hawat never changes the user's branches, `HEAD`, index, working tree, stashes or remote-tracking branches. Everything it adds to the repository (fetched commits, internal checkouts, generated reviews) can be removed with `hawat clean` (or `/hawat:hawat clean`), after which the repository's refs, configuration, working tree and files are as they were before Hawat ran. Fetched objects that nothing references may remain until git's own garbage collection removes them.
- R6: Two Hawat runs in the same repository at the same time, on the same or different targets, both succeed and do not affect each other's output.

### Output

- R7: The review is one HTML file in `.hawat/reviews/` in the repository. `.hawat/` is excluded from git without editing any tracked file.
- R8: The review opens and works fully offline in a current Chrome or Firefox, without Hawat, git or the repository present. Safari is wanted too, but nothing tests it yet, so it isn't promised; how to test it is for a separate spec.
- R9: For a PR or SHA-range target, identical inputs (base and head commits, PR number, title and URL for a PR, the Hawat build, and Hawat configuration in the repository if any) produce the same review on any machine: the same change model and fingerprint. The review file holds the model compressed, so its bytes may differ between machines whose Node builds compress differently; on one machine they are identical. A repeated run overwrites the file with identical content.
- R10: For the current work, identical commits and identical file contents produce an identical review. The review marks itself as **local**: it covers uncommitted work and cannot be reproduced from commit SHAs.
- R11: The review shows its fingerprint, the base and head commits, and for a PR its number, title and link. Two reviews with the same fingerprint have identical content.
- R12: The review explains its own markers (new, changed, removed, renamed, breaking, local) in a legend.

### Change map

- R13: The review shows a map of every changed file and every file that imports, or is imported by, a changed file. Changed files are marked new, changed, removed or renamed; unchanged neighbours are visually secondary.
- R14: Map connections are import relations: TS/JS imports and re-exports, CSS `@import`, and HTML `<script src>` and `<link href>` that point to files in the repository.
- R15: The user switches the map between the base and the head state. Each state shows the files and connections as they exist in that state.
- R16: Inside a changed supported file, the map shows which top-level entities (functions, classes, components, types, constants, selectors) are new, changed or removed.
- R17: Other files appear on the map as files without inner structure. No changed file is ever left out of the review.

### Contracts

- R18: The review lists every contract added, removed or changed by the change, grouped by file, each showing its form before and after.
- R19: Breaking contract changes are marked as breaking and listed first.

### Code drill-down

- R20: From any file, entity or contract in the review, the user reaches its code: the diff of that entity or file, and the full file content at base and head.
- R21: Unchanged neighbour files on the map show their full content at head.
- R22: Lockfiles and binary files are listed with their status and, for lockfiles, added and removed line counts. Their content is not included.
- R23: A supported file that cannot be parsed (for example, a syntax error) appears as an other file with a note that it could not be parsed. The review is still produced.

### Errors

- R24: Hawat stops with a message naming the problem and what the user can do when: the folder is not a git repository; the target does not exist, even after fetching; a PR target is given but `gh` is not installed or not signed in; fetching is needed but the remote is unreachable; the change contains no differences.

### Performance

- R25: For a change of 100 changed files in a repository of about 2,000 files, generation finishes within 30 seconds on a laptop with 4 CPU cores, 16 GB memory and an SSD, excluding fetch time. Larger changes may take longer but finish.

## Out of scope

- AI annotations of any kind: intent, summaries, grouping, risk.
- Sets of related PRs.
- Intent sources (PR description shown beyond its title, linked issues, docs, trackers, Hex specs).
- Folding of noise (generated files, pure renames, formatting-only changes) beyond R22.
- Links between changed code and tests.
- Inner structure of Markdown, JSON, YAML and languages other than TS/JS, HTML and CSS.
- PR metadata from hosts other than GitHub. SHA ranges work for any host.
- Comments, approvals or any write to the code host.
- Harnesses other than Claude Code, and a server mode.
- Shared stored results.

## Scenarios

### R1, R2: starting a review

```gherkin
Scenario: Review a PR from Claude Code
  Given a repository with GitHub PR 42
  When the user runs "/hawat:hawat 42" in Claude Code
  Then a review of PR 42 is written to .hawat/reviews/
  And it opens in the default browser
  And Claude reports the file path

Scenario: Ask in own words
  Given a repository with GitHub PR 42
  When the user asks Claude "show me a Hawat review of PR 42"
  Then the same review as for "/hawat:hawat 42" is produced

Scenario: Same result from the terminal
  Given a repository with GitHub PR 42
  When the user runs "hawat 42" in a terminal
  Then the review file is byte-identical to the one "/hawat:hawat 42" produces
```

### R3: targets

```gherkin
Scenario: PR URL target
  When the user runs "hawat https://github.com/owner/repo/pull/42"
  Then the last common commit of PR 42's base branch and head is reviewed against its head commit

Scenario: SHA range target
  When the user runs "hawat a1b2c3d..e4f5a6b"
  Then commit a1b2c3d is reviewed against commit e4f5a6b

Scenario: No target reviews current work
  Given branch "feature" left "master" at commit M
  And "feature" has 2 commits, a staged edit, an unstaged edit and an untracked new file
  When the user runs "hawat"
  Then the review covers the 2 commits, both edits and the new file, compared to M

Scenario: On the base branch
  Given the current branch is "master", the base branch
  And there is one unstaged edit
  When the user runs "hawat"
  Then the review covers only the unstaged edit, compared to HEAD

Scenario: Ignored files stay out
  Given an untracked file matched by .gitignore
  When the user runs "hawat"
  Then that file does not appear in the review
```

### R4, R5: fetching and leaving no trace

```gherkin
Scenario: PR commits not yet local
  Given PR 42's head commit is not in the local clone
  When the user runs "hawat 42"
  Then Hawat fetches the commits and produces the review
  And the user's branches, HEAD, index, working tree and remote-tracking branches are unchanged

Scenario: Clean restores the repository
  Given Hawat has run on several targets
  When the user runs "hawat clean"
  Then no refs, checkouts or files added by Hawat remain
  And the repository's refs and files are identical to before the first run
```

### R6: concurrent runs

```gherkin
Scenario: Two reviews at once
  When "hawat 42" and "hawat 43" run at the same time in the same repository
  Then both reviews are produced
  And each is byte-identical to the review produced by running it alone
```

### R7, R8: output file

```gherkin
Scenario: Review is git-ignored without touching .gitignore
  When the user runs "hawat 42"
  Then "git status" shows no new or modified files
  And .gitignore is unchanged

Scenario: Opens offline elsewhere
  Given a review file copied to a machine without network, Hawat or the repository
  When it is opened in Firefox
  Then every view and every drill-down works
  And the browser makes no network requests
```

### R9, R10, R11: determinism and fingerprint

```gherkin
Scenario: Two machines, same review
  Given two clones of the same repository on different operating systems
  When both run "hawat a1b2c3d..e4f5a6b" with the same Hawat version
  Then the reviews have identical content
  And both show the same fingerprint

Scenario: Local review is marked
  Given uncommitted changes
  When the user runs "hawat"
  Then the review is marked local
  And running "hawat" again without changes produces an identical file

Scenario: Different change, different fingerprint
  Given reviews of "a..b" and "a..c" where b and c differ
  Then their fingerprints differ

Scenario: PR header
  When the user opens the review of PR 42
  Then it shows "#42", the PR title, a link to the PR, the base and head SHAs and the fingerprint
```

### R12: legend

```gherkin
Scenario: Markers explained
  When the user opens any review
  Then a legend explains new, changed, removed, renamed, breaking and local
```

### R13–R17: change map

```gherkin
Scenario: Changed files and neighbours
  Given a change that modifies "src/cart.ts"
  And "src/checkout.ts" imports "src/cart.ts" and is unchanged
  When the user opens the review
  Then the map shows "src/cart.ts" marked changed
  And "src/checkout.ts" as a secondary neighbour connected to it

Scenario: Before and after
  Given a change that removes "src/legacy.ts" and adds "src/modern.ts"
  When the user switches the map to base
  Then "src/legacy.ts" and its connections are shown and "src/modern.ts" is not
  When the user switches the map to head
  Then "src/modern.ts" and its connections are shown and "src/legacy.ts" is not

Scenario: Renamed file
  Given a change that moves "src/a.ts" to "src/b.ts" without other edits
  Then the map shows one file marked renamed from "src/a.ts" to "src/b.ts"

Scenario: CSS and HTML connections
  Given "index.html" links "styles/main.css" which imports "styles/tokens.css"
  And the change modifies "styles/main.css"
  Then the map connects "index.html" to "styles/main.css" and "styles/main.css" to "styles/tokens.css"

Scenario: Entities inside a file
  Given a change that adds function "applyDiscount" and changes component "CartRow" in "src/cart.tsx"
  Then the map shows "applyDiscount" as new and "CartRow" as changed inside "src/cart.tsx"

Scenario: Other files are never dropped
  Given a change that modifies "README.md" and "config.yaml"
  Then both appear on the map as changed files without inner structure
```

### R18, R19: contracts

```gherkin
Scenario: Breaking change listed first
  Given a change that removes exported function "formatPrice"
  And adds exported function "formatCurrency"
  Then the contracts list shows "formatPrice" as removed and breaking, first
  And "formatCurrency" as added

Scenario: Required prop added
  Given component "CartRow" gains required prop "currency"
  Then "CartRow" is listed as breaking with its props before and after

Scenario: Optional prop added
  Given component "CartRow" gains optional prop "compact"
  Then "CartRow" is listed as changed, not breaking

Scenario: Server endpoint path changed
  Given a Hono route "app.get('/api/cart', …)" changes to "app.get('/api/basket', …)"
  Then "GET /api/cart" is listed as removed and breaking
  And "GET /api/basket" as added

Scenario: RTK Query endpoint removed
  Given endpoint "getCart" is removed from a createApi definition
  Then "getCart" is listed as removed and breaking

Scenario: React Router route added
  Given a route object with path "/orders/:id" is added
  Then route "/orders/:id" is listed as added, not breaking

Scenario: CSS selector removed
  Given a change that removes ".cart-row--active" from "styles/cart.css"
  Then ".cart-row--active" is listed as removed and breaking

Scenario: No contract changes
  Given a change that only edits a function body
  Then the contracts list says no contracts changed
```

### R20–R23: drill-down

```gherkin
Scenario: From contract to code
  Given the contracts list shows "CartRow" as changed
  When the user selects "CartRow"
  Then the diff of "CartRow" is shown
  And the user can view "src/cart.tsx" in full at base and at head

Scenario: Neighbour content
  When the user selects unchanged neighbour "src/checkout.ts"
  Then its full content at head is shown

Scenario: Lockfile not inlined
  Given a change that adds 812 and removes 40 lines in "pnpm-lock.yaml"
  Then "pnpm-lock.yaml" is listed as changed with "+812 −40"
  And its content is not in the review file

Scenario: Binary file
  Given a change that replaces "logo.png"
  Then "logo.png" is listed as changed without content

Scenario: Unparseable file
  Given "src/broken.ts" at head contains a syntax error
  Then "src/broken.ts" appears without inner structure, with a note that it could not be parsed
  And its text diff is available
  And the rest of the review is complete
```

### R24: errors

```gherkin
Scenario: Not a repository
  When the user runs "hawat" outside a git repository
  Then Hawat stops with a message that the folder is not a git repository

Scenario: Unknown PR
  When the user runs "hawat 99999" and PR 99999 does not exist
  Then Hawat stops with a message that PR 99999 was not found

Scenario: gh missing
  Given "gh" is not installed
  When the user runs "hawat 42"
  Then Hawat stops with a message that PR targets need the GitHub CLI, and that a SHA range works without it

Scenario: Offline fetch
  Given PR 42's commits are not local and the remote is unreachable
  When the user runs "hawat 42"
  Then Hawat stops with a message that it could not reach the remote

Scenario: Nothing to review
  Given the current branch has no commits since its base and no uncommitted changes
  When the user runs "hawat"
  Then Hawat stops with a message that there are no changes to review
```

### R25: performance

```gherkin
Scenario: 100-file change
  Given a repository of about 2,000 files with all commits local
  And a change of 100 changed files
  When the user runs "hawat <base>..<head>" on a laptop with 4 cores, 16 GB memory and an SSD
  Then the review is written within 30 seconds
```
