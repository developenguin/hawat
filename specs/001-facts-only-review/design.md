---
status: approved
---
# 001: Design

## Approach

A pipeline of pure stages between two I/O edges: git on one side, the review file on the other.

```
target ──► Resolve ──► Snapshots ──► Changes ──► Extract ──► Compare ──► Model ──► Render ──► .hawat/reviews/*.html
           (git, gh)   base, head    files,      entities,   contracts,  canonical  template +
                                     diffs       contracts,  breaking,   JSON,      viewer bundle
                                                 imports     graph       fingerprint
```

| Stage | Input → output | I/O |
|---|---|---|
| Resolve | target text → `ResolvedTarget` (base and head ids, PR metadata, local flag) | git, gh, fetch |
| Snapshots | ids → two `Snapshot`s: file list and file bytes | git object store, working tree |
| Changes | snapshots → changed files with status, line counts, line diffs | none |
| Extract | file bytes → entities, contracts, imports, highlight tokens per file | none (WASM parsing) |
| Compare | base and head extractions → entity changes, contract changes with breaking flags, import graphs, neighbours | none |
| Model | everything above → `ChangeModel`, canonical JSON, fingerprint | none |
| Render | model + prebuilt viewer bundle → one HTML string | reads bundle |
| Store | HTML → file in `.hawat/reviews/`, opened in browser | file system, browser |

Every stage after Snapshots is a pure function of its input. Each I/O dependency (`CommandRunner`, `FileSystem`, `BrowserOpener`, `Environment`) is injected, so tests substitute fakes.

### Modules

```
src/
  cli/           hawat entry point, argument parsing, exit codes, messages
  core/
    target/      parse and resolve targets
    git/         CommandRunner, GitRepository (ls-tree, cat-file, fetch, merge-base, refs)
    github/      PullRequestSource (gh pr view)
    snapshot/    CommitSnapshot, WorkingTreeSnapshot
    changes/     file changes, rename detection, lockfile and binary classification, line diffs
    parsing/     tree-sitter loading, highlight tokens
    languages/   typescript/, html/, css/: entities, contracts, imports per language
    graph/       import resolution (relative, tsconfig paths), import graphs, neighbours
    contracts/   contract comparison and breaking rules
    model/       ChangeModel types, canonical JSON, fingerprint
    render/      HTML assembly
  store/         review files, git exclude entry, clean
  viewer/        React app, built by Vite into dist/viewer/
plugin/          Claude Code plugin (adapter; core never imports it)
.claude-plugin/  marketplace.json
test/
  fixtures/      scripts that build fixture repositories
  golden/        expected change models
  viewer/        Playwright tests
```

### Resolve

- **Git present**: `git --version` first. Missing git, or a version below 2.30 (needed for `rev-parse --end-of-options`, `--no-write-fetch-head` and `--no-auto-maintenance`), stops with the matching message ([interface-cli.md](interface-cli.md#messages-r24)). A repository without commits (unborn `HEAD`) stops with "no commits yet".
- **git environment**: every git call runs with `LC_ALL=C` (English stderr for the patterns below) and `GIT_NO_REPLACE_OBJECTS=1` (replace refs would make the same SHAs show different content, Constitution 1).
- **Range** `<a>..<b>`: git's meaning. A missing side is `HEAD` (`a..` = `a..HEAD`, `..b` = `HEAD..b`). `<a>...<b>` compares the merge-base of `a` and `b` against `b`. Each side resolves with `git rev-parse --verify --end-of-options <rev>^{commit}` to a full SHA. A side that is a full 40-hex SHA and does not resolve is fetched by SHA (below; with no remote to fetch from, "couldn't find"); any other unresolved side, short SHAs included, is "couldn't find" for a range; for a PR (moved after lookup, or a mirror without its commits) the fetch failure names the missing commit. Identical sides, or identical trees: "nothing to review".
- **PR** (number or URL): `gh pr view <n|url> --json number,title,url,state,baseRefName,headRefName,baseRefOid,headRefOid,mergeCommit` (`mergeCommit` gives a merged PR's range example; the returned number and SHAs are validated; a URL outside github.com is an internal error). URLs are accepted for `github.com` (also `www.`, `http://`, a trailing slash, trailing segments such as `/files`, a query or a fragment); other hosts are an invalid target. The PR's `<owner>/<repo>` comes from the returned `url`; when `gh pr view` fails for a number, from `gh repo view --json nameWithOwner`; if that fails too, the message leaves out `in <owner>/<repo>`. `state` other than `OPEN` stops with "only open PRs". Compared against: the merge-base of `baseRefOid` and `headRefOid` (spec R3).
- **gh failures**, classified in this order: `gh` not on PATH → not installed; `gh auth status --hostname github.com` exits non-zero → GitHub unreachable when its output matches the unreachable patterns below (it checks the token online), else not signed in; stderr mentions `gh repo set-default` → no default repository; stderr contains `Could not resolve to a PullRequest` or `no pull requests found` → PR not found; stderr contains `dial tcp`, `no such host`, `connection refused`, `timeout`, `could not connect` or `error connecting to` → can't reach GitHub; anything else → exit 3.
- **Remote choice** for a repository `<owner>/<repo>`: remotes whose configured `remote.<name>.url` or `git remote get-url` (which applies `url.<x>.insteadOf`) normalises to the same host, owner and repo. Normalising: parse `https://`, `ssh://` and `user@host:path` forms; drop credentials, port and a trailing `.git`; compare case-insensitively. Several matches: the current branch's upstream remote, else `origin`, else the first by name. None: the "PR from another repository" message.
- **Fetch**, only for SHAs missing locally (PR head, PR base, range side), so runs on local commits work offline: `git fetch --no-tags --no-write-fetch-head --refmap= --no-auto-gc --no-auto-maintenance --no-recurse-submodules <remote> <refspec>…`. The empty `--refmap=` stops git from updating remote-tracking branches (R5). Refspecs: `+<headRefOid>:refs/hawat/pull/<n>/head` and `+<baseRefOid>:refs/hawat/pull/<n>/base` for PRs (by SHA, so a push between `gh` and fetch can't change what is reviewed); `+<sha>:refs/hawat/commit/<sha>` for ranges, from the remote chosen as for "no target" below. A failure whose stderr contains `cannot lock ref` (concurrent run) is retried once. Stderr containing `not our ref` means the remote doesn't have the commit (servers say this for missing and for unadvertised objects alike): "couldn't find" for a range; for a PR (moved after lookup, or a mirror without its commits) the fetch failure names the missing commit. A host refusing SHA fetches (stderr contains `does not allow request for unadvertised object` or `want … not valid`) gets its own message. Access denied matches `error: 403`, not a bare `403`, because git echoes SHAs in stderr.
- **Merge-base**: `git merge-base --all A B`; with several results the lexicographically smallest SHA is used (deterministic). No result (unrelated histories) or a shallow clone without the ancestor (`git rev-parse --is-shallow-repository` is `true`): stop with the matching message.
- **No target**: `<remote>` is the current branch's upstream remote, else `origin`. Base branch: the branch `refs/remotes/<remote>/HEAD` points to. Comparison point: merge-base of `HEAD` and the base branch; on the base branch itself (current branch name equals the base branch name without the `<remote>/` prefix) or with a detached `HEAD`: `HEAD`. Missing `<remote>/HEAD`: "default branch unknown". No remote at all: comparison point `HEAD`.
- **Labels** (`Revision.label`): range sides as typed (`HEAD` for a missing side); for `a...b` the base label is `merge-base of a and b`; PR base `<baseRefName>`, PR head `<headRefName>`; local base: the base branch name without the remote prefix (`master`), or `HEAD`.

### Snapshots

- `CommitSnapshot`: `git ls-tree -r -z --full-tree <sha>` for paths, modes and object ids; one `git cat-file --batch` process for bytes. Symlinks (mode 120000) are other files whose text is the link target. Submodules (160000) are other files whose text is `Subproject commit <sha>`.
- `WorkingTreeSnapshot`: paths from `git ls-files -z --cached --others --exclude-standard`, minus `git ls-files -z --deleted`, minus anything under `.hawat/`. Modes from `lstat` (symlink 120000; executable 100755 when `core.fileMode` is true, else the index mode for tracked files and 100644 for untracked). Gitlink SHAs from `git ls-files -z -s`; an untracked nested repository (`dir/`) is an other file with text `Untracked nested repository`.
  - Regular files: `git hash-object --stdin-paths` (no `-w`) gives each file's id with git's filters applied. A file whose id equals the comparison commit's blob is read from the object store; others from disk as-is.
  - Symlinks are read with `readlink`, never followed; submodules take their SHA from `ls-files -s`.
  - A file that can't be read (permissions) stops the run: "can't read <path>".
  - Unmerged paths (`ls-files -s` stages 1–3, during a merge or rebase conflict) stop the run: "resolve the conflict first".
- Decoding: a file is binary when its first 8,000 bytes contain a NUL byte (git's rule) or it is not valid UTF-8. Text is decoded as UTF-8; a leading BOM is removed; `\r\n` and lone `\r` become `\n`. All parsing, highlighting, ranges and diffs use this normalised text.

### Changes

- Pair paths across snapshots: same path → changed when the object id or the mode differs; one side only → new or removed. A removed and a new file with identical id and mode → renamed (ADR 0009); several candidates pair by sorted path.
- `notes` (sorted): `mode <old> → <new>` whenever the mode differs; `line endings or byte order mark only` when the bytes differ but the normalised text doesn't (then no hunks).
- Binary on either side → kind `binary`; binary wins over lockfile (`bun.lockb`). Lockfile: basename in the spec's list, anywhere in the tree (R22).
- Line diffs: jsdiff `structuredPatch` with 3 context lines; its `\ No newline at end of file` lines are dropped. A file needing more than 10,000 edits (a regenerated lockfile or bundle) isn't diffed: it shows as removed in full and added in full, (R25).
- No changed file at all: "nothing to review" (R24).

### Extract

One tree-sitter `Parser` per grammar, loaded once from the pinned WASM files: `.ts` → `typescript`; `.tsx` → `tsx`; `.js`, `.jsx`, `.mjs`, `.cjs` → `javascript` (which parses JSX); `.html` → `html`; `.css` → `css`. Other extensions, `.mts` and `.cts` included, are other files (spec Definitions).

A file whose tree on either side contains an `ERROR` or `MISSING` node is unparseable (R23): kind `other` with `parseError: true`, plain text on both sides, no entities, contracts or outgoing edges. Edges from other files into it stay. HTML and CSS are the exception: entities, contracts and references come from tolerant parsers (parse5 for HTML, css-tree for CSS; ADR 0012) that recover from every input, so those files are never unparseable. The tree-sitter grammars still produce their highlights, from whatever tree they recognised.

Extraction results are cached per blob id within one run, so unchanged files are parsed once.

| Language | Entities (R16) | Contracts (spec Definitions) | Imports (R14) |
|---|---|---|---|
| TS/JS | top-level `function`, `class`, `const`/`let`/`var` declarators, `type`, `interface`, `enum`, default export | exported declarations, `export { a as b }`, `export … from`, `export *`, default export; components; endpoints; RTK Query endpoints; React Router routes | `import … from`, `export … from`, `import()` and `require()` with a literal string |
| HTML | elements with an `id` | element ids; `name` of `input`, `select`, `textarea` | `<script src>`, `<link href>` |
| CSS | rules by selector text, prefixed by enclosing at-rules (`@media (…) .a`); `@keyframes` | class and id selectors, custom properties declared, `@keyframes` names | `@import` |

Entity rules:

- Kind for a variable declarator follows its initializer: arrow or function expression → `function`; class expression → `class`; otherwise `variable`. Any top-level declaration meeting the component rule ([interface-change-model.md](interface-change-model.md#components)), `memo(…)`/`forwardRef(…)` wrappers included, is a `component`, exported or not.
- Default export: a named declaration (`export default function CartRow`) is one entity of its own kind and name; `export default Foo` referring to a declaration adds no entity; only anonymous declarations and expressions get kind `default-export`, name `default`.
- Destructured declarators (`const {a, b} = obj`) give one `variable` entity per bound name.
- HTML element entities are named `#id`. A CSS selector list (`.a, .b`) is one rule named by its full text.
- Identity is kind + name. Duplicates (function overloads, merged declarations, repeated selectors in the same at-rule context) become one entity spanning from the first start line to the last end line.
- An entity is changed when its source text, with line endings normalised, differs. Comment edits inside its statement count; a comment before it belongs to no entity.
- CSS rule names collapse whitespace runs in selectors and at-rule preludes to one space.

Highlighting: queries are composed per grammar from the pinned packages: `javascript` = javascript `highlights.scm` + `highlights-jsx.scm`; `typescript` = javascript `highlights.scm` + typescript `highlights.scm`; `tsx` = those plus `highlights-jsx.scm`; `html` and `css` = their own `highlights.scm`. The queries list generic patterns before specific ones, so for the same range the last matching pattern wins; then, in document order, a capture overlapping an already kept range is dropped. Output: `[start, end, capture]` sorted by start, UTF-16 offsets into the normalised text.

### Graph

- Import resolution in the snapshot's file list, never on disk:
  - TS/JS relative specifiers: exact path, then extensions `.ts .tsx .js .jsx .mjs .cjs`, then `index` with those extensions; a `.js`/`.mjs`/`.cjs` specifier also tries `.ts`/`.tsx`.
  - Aliases: `paths` and `baseUrl` from the nearest `tsconfig.json` or `jsconfig.json` above the importing file (`tsconfig.json` wins in the same folder), resolved as TypeScript does: `paths` relative to `baseUrl`, else to the config file that declares them; the longest matching prefix wins; substitutions are tried in order and the first existing file wins; a missing `include` means `**/*`. A config that doesn't parse contributes no aliases. `extends` (string or array, relative paths only) applies in order. When that file has `references` and its own `include`/`files` don't cover the importing file, the referenced configs are tried in order and the first whose `include` covers it is used. `include` matching supports folder prefixes, `*` and `**`. Read as JSONC (comments and trailing commas allowed).
  - HTML: relative to the HTML file's folder; a leading `/` also means the HTML file's folder (Vite's root convention).
  - CSS `@import "x"` and `@import url(x)`: relative to the CSS file, exact path only.
  - Anything else (packages, URLs, `/`-rooted CSS, unresolvable): no edge.
- One graph per snapshot. Neighbours (R13) are files with an edge to or from a changed file in either graph. `graph.base` and `graph.head` hold only edges whose both ends are changed files or neighbours, with each snapshot's own paths; the viewer maps a renamed file's `previousPath` onto its single node.
- The map's node set is the union of both states; the viewer hides nodes and edges absent from the selected state, so positions stay put when toggling (R15).

### Model and fingerprint

- `ChangeModel` is the only thing the viewer receives ([interface-change-model.md](interface-change-model.md)).
- Canonical JSON: object keys sorted, arrays in their defined sort order, no insignificant whitespace, UTF-8, `\n` only. Every string sort (keys, paths, names) compares UTF-8 bytes, as git does.
- `buildHash`: first 12 hex of SHA-256 over Hawat's own build: every file under `src/` and `dist/viewer/`, sorted by path, each as path, NUL, bytes. Computed once per run. It is part of the model, so two reviews with the same fingerprint come from the same Hawat code and viewer (R11), also before the first versioned release.
- Fingerprint: first 12 hex of SHA-256 over the canonical JSON of the model without the fingerprint field. The model includes Hawat's version, `buildHash` and, for PRs, number, title and URL, so a retitled PR gets a new fingerprint (R11).
- Spec 001 reads no repository configuration; "Hawat configuration in the repository" (R9) is empty.

### Render

`render(model, bundle)` fills `src/core/render/template.html`: inlined `viewer.css`, the model's canonical JSON, compressed with Node's gzip and written as base64, as `<script type="application/gzip" id="hawat-model">` (the browser unpacks it with `DecompressionStream`; ADR 0014), and inlined `viewer.js`. In the inlined bundle, `</script` and `</style` (any case) become `<\/script` and `<\/style`, and `<!--` in the script becomes `\x3C!--`, which keeps its meaning in strings, regular expressions and templates (so no `<!--<script` can leave the script data state). No other inputs. The bundle is built by `pnpm install` (`prepare` script) from pinned versions. A missing `dist/viewer/` stops with the "viewer not built" message.

### Store

- Path: `<worktree root>/.hawat/reviews/<name>.html`; `<name>` is `pr-<n>-<fingerprint>`, `range-<base 7>-<head 7>-<fingerprint>` or `local-<fingerprint>`.
- Written to a temporary file in the same folder, then renamed: concurrent runs never see partial files (R6).
- Exclude entry, in `<common git dir>/info/exclude` (shared by linked worktrees):
  - Hawat's entry is exactly two lines: a comment `# hawat` and `/.hawat/`. Present already: nothing to do. The store writes the entry before creating `.hawat/`.
  - The comment records what Hawat changed besides the entry, as a parenthesised list: `created file`, `created info folder`, `added newline` (a file without a trailing newline gets one before the entry). Example: `# hawat (added newline)`.
  - Clean removes each entry and undoes what its comment lists.
  - Concurrent runs may both append; clean removes every Hawat entry, and duplicates are harmless before that.
- `hawat clean`:
  - deletes `refs/hawat/*` (`git for-each-ref` + one `git update-ref --stdin` transaction of deletes);
  - deletes `.hawat/` in every worktree from `git worktree list --porcelain`;
  - removes every Hawat entry (both lines) from the exclude file, and deletes the file (and `info/`, if Hawat created it and it is empty) when Hawat created it and nothing else remains. The user's own lines, `/.hawat/` included, are never touched.
- Opening (R1): `open` (macOS), `xdg-open` (Linux), `cmd /c start ""` (Windows). Skipped when `--no-open` is given, `SSH_CONNECTION` or `SSH_TTY` is set, `CLAUDE_CODE_REMOTE` is set, `/.dockerenv` exists, on Linux neither `DISPLAY` nor `WAYLAND_DISPLAY` is set, or on Windows the path contains one of `& | < > ^ % "`, which `cmd` would act on. An opener that is missing or exits non-zero: exit 0 with "Couldn't open a browser" on stderr. The opener starts detached with no pipes and, on Windows, without a console window (a browser that `xdg-open` starts would otherwise keep Hawat waiting until it closes) and Hawat waits for its exit for at most 3 seconds; one still running then counts as opened.

### Viewer

Layout, interaction and visual rules: [interface-viewer.md](interface-viewer.md).

## Decisions

| Decision | Chosen | Alternatives | ADR |
|---|---|---|---|
| Git access | Object store; no worktrees | Worktrees | 0007 |
| Parsing | web-tree-sitter 0.27.3 with pinned grammar WASM; parse5 8.1.1 and css-tree 3.2.1 for HTML and CSS facts | Babel, TypeScript parser, PostCSS; the HTML and CSS grammars alone (they report errors on valid input) | 0001, 0012 |
| Line diffs | jsdiff 9.0.0; exact-content renames | `git diff` | 0009 |
| Highlighting | tree-sitter highlight queries at generation | Shiki, Prism in the viewer | 0009 |
| Viewer | React 19.3.1 + @dagrejs/dagre 3.1.5, built with Vite 8.4.4 | Preact, vanilla; ELK (license) | 0008 |
| Layout | Three panes: contracts and files, map, code | Story scroll, map-first overlay | — |
| Status markers | Symbol + line style + label + lightness-separated colours | Colour only; hue-only palettes | Constitution 14 |
| PR comparison | Merge-base of base tip and head | Base tip | spec R3 |
| Imports | Relative + tsconfig/jsconfig paths | + workspaces; relative only | — |
| Install | Clone, `pnpm install`, `pnpm add --global .`; repo is a plugin marketplace | Plugin calls source directly | 0010 |
| CLI runtime | Node 26 type stripping, no CLI build | tsc/Vite build | 0010 |
| Testing | Vitest + Playwright, environment-variation determinism, no CI | + CI matrix | 0011 |
| Fingerprint | SHA-256 of canonical model (incl. build hash), 12 hex | Hash of HTML | — |
| Range fetch | Missing SHA-like sides fetched by SHA | Ranges must be local | spec R4 |
| Manual proof | `@acceptance` scenarios confirmed by the user | Rephrased scenarios | — |
| Review name | `<kind>-<id>-<fingerprint>.html` | Fixed name per target | — |
| Argument parsing | `node:util` `parseArgs` | commander, yargs | — |
| JSONC | In-house comment and trailing-comma stripper | jsonc-parser dependency | — |

New dependencies (all asked and approved), pinned exactly:

| Package | Version | License | Kind |
|---|---|---|---|
| web-tree-sitter | 0.27.3 | MIT | runtime |
| tree-sitter-typescript | 0.23.2 | MIT | runtime (WASM, queries) |
| tree-sitter-javascript | 0.25.0 | MIT | runtime (WASM, queries) |
| tree-sitter-html | 0.23.2 | MIT | runtime (WASM, queries) |
| tree-sitter-css | 0.25.0 | MIT | runtime (WASM, queries) |
| parse5 | 8.1.1 | MIT; its dependency `entities` is BSD-2-Clause | runtime |
| css-tree | 3.2.1 | MIT; its dependencies `mdn-data` (CC0-1.0) and `source-map-js` (BSD-3-Clause) | runtime |
| diff | 9.0.0 | BSD-3-Clause | runtime |
| react, react-dom | 19.3.1 | MIT | bundled into the viewer |
| @dagrejs/dagre | 3.1.5 | MIT | bundled into the viewer |
| @fontsource/jetbrains-mono | 5.3.1 | MIT package, font SIL OFL 1.1 | font inlined into the viewer (Latin 400, 700) |
| vite | 8.4.4 | MIT | dev |
| @vitejs/plugin-react | 6.3.1 | MIT | dev |
| @types/react | 19.3.4 | MIT | dev |
| @types/react-dom | 19.3.0 | MIT | dev |
| @playwright/test | 1.66.1 | Apache-2.0 | dev |

The grammar packages' native install scripts never run: pnpm 11 blocks dependency build scripts unless allowed, and `pnpm-workspace.yaml` lists the grammar packages as `allowBuilds: false` so that `pnpm install` doesn't fail on them.

## Interfaces

- [interface-cli.md](interface-cli.md): `hawat` command, arguments, output, exit codes, messages
- [interface-claude-code.md](interface-claude-code.md): plugin, `/hawat` skill, install
- [interface-viewer.md](interface-viewer.md): review layout, interactions, markers, accessibility
- [interface-change-model.md](interface-change-model.md): the JSON contract between pipeline and viewer, and the contract rules

## Data and migrations

No persistent data besides review files, `refs/hawat/*` and Hawat's two-line entry in `.git/info/exclude` (with the file and `info/` if Hawat created them), all removed by `hawat clean`. No migrations.

## Testing

| Level | Proves |
|---|---|
| Unit (Vitest) | Target parsing; contract and breaking rules per language (R18, R19); entity extraction (R16); import resolution (R14); rename and lockfile classification (R17, R22); canonical JSON and fingerprint (R11); JSONC stripping; browser-open decision (R1); colour contrast and colour-blind distinguishability of the palette (Constitution 14) |
| Integration (Vitest) | Fixture repositories built by scripts, run through the full CLI with a fake `gh` runner and a local bare repository as remote: targets (R3), fetch (R4), no trace and clean (R5), concurrency (R6), output location and exclude (R7), determinism (R9, R10), errors (R24). Change models compared to golden files |
| Determinism (Vitest) | Each integration case (golden models and command-line reviews) runs twice. The golden-model cases run once more on a copy of the repository with a different timezone, working directory, `core.autocrlf` and `HOME` (empty git config). One full-program test varies the same things plus the locale, in its own process, and reversed file creation order. All outputs byte-identical on the one machine the tests run on (R9, ADR 0011, ADR 0014) |
| Viewer (Playwright) | Global setup runs the Vite build, then generates reviews by running the CLI on fixture repositories; reviews open from `file://` in Chromium and Firefox (WebKit is not run, decided with the user in chunk 12) with all network requests failing the test: offline (R8), header and legend (R11, R12), map and toggle (R13–R17), contracts (R18, R19), drill-down (R20–R23), markers carry text or symbols (Constitution 14) |
| Plugin | The `/hawat` skill's command is checked by a unit test on `SKILL.md`; the conversational path (R1) is an acceptance step |
| Performance | `pnpm test:perf`: generated 2,000-file repository with 100 changed files, timed (R25). Not in `pnpm check`, because timing on a loaded machine is unreliable; the build loop runs it on the final chunk |

Scenarios in `features/*.feature` are not run by a Gherkin runner. Each has a Vitest or Playwright test whose name is the scenario title, placed by the level above; its `@wip` tag is removed when that test passes. Scenarios tagged `@acceptance` can't be proven in `pnpm check`: they become acceptance steps in the PR, and `@wip` is removed after the user confirms them. "100-file change" is `@acceptance` too, proven by `pnpm test:perf` in the build loop.

Determinism from the start: the integration helper runs every case twice and compares bytes from chunk 04b on (CODE-STANDARDS); chunk 19 adds the environment variation.

Test layout: Vitest runs `src/**/*.test.ts` and `test/**/*.test.ts`; Playwright runs `test/viewer/**/*.spec.ts`. The viewer has its own `src/viewer/tsconfig.json` (DOM lib, `jsx: react-jsx`); the root `tsconfig.json` excludes `src/viewer`, and `pnpm typecheck` checks both. `pnpm test:setup` installs Playwright's browsers (`playwright install chromium firefox` (no `--with-deps`: it needs root; a Linux machine missing system libraries runs `pnpm exec playwright install-deps` itself)); README documents it for contributors, and `pnpm check` reports a missing browser with that command.

Performance fixture (R25): generated deterministically from a fixed seed. 2,000 files: 1,300 `.ts`/`.tsx`, 200 `.js`, 150 `.css`, 50 `.html`, 300 other (Markdown, JSON). Text files average 120 lines; each TS/JS file imports 3 others. The change touches 100 files: 60 changed, 20 new, 10 removed, 10 renamed, including at least one lockfile. The test also records the review file size; budget: 5 MB.
