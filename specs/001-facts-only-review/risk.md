# 001: Risks

| Hazard | Likelihood | Control | Proven by |
|---|---|---|---|
| Output differs between machines (locale, timezone, paths, line endings, git version, file order) | Medium | Object-store reads; jsdiff instead of `git diff`; canonical JSON; sorted collections; no environment in the model | Determinism tests with varied environment (design Testing); "Two machines, same review" |
| Viewer bundle differs between machines, because it is built at install | Low | Pinned exact versions and lockfile; bundle has no environment input | Determinism test builds the bundle twice in different folders and compares bytes |
| Cross-OS behaviour unproven without CI (ADR 0011) | Medium | Paths handled as POSIX strings from git, never `path.join` on model paths; `git` output read with `-z` | Path unit tests in chunk 01; "Two machines, same review" as acceptance step |
| Hawat changes the user's repository state | Low | Fetch only into `refs/hawat/*` with `--no-write-fetch-head --refmap= --no-auto-gc --no-auto-maintenance`; read-only git commands otherwise; no checkouts | "PR commits not yet local"; "Clean restores the repository" (compares all refs, index, config and working tree before and after) |
| Concurrent runs corrupt output or refs | Low | Temp file + rename; separate refs per PR; ref-lock retry | "Two reviews at once" |
| Grammar WASM incompatible with web-tree-sitter | Low | Versions pinned; checked during shaping (ABI 14 and 15 load in 0.27.3) | Parsing unit tests in chunk 05 |
| Contract or breaking detection wrong (false "safe") | Medium | Rules defined in interface-change-model.md; syntax-only rules; unknown types reported as `unspecified`, never as unchanged | Unit tests per rule; contract scenarios |
| Review file too large for big changes | Medium | Model compressed (ADR 0014); lockfiles and binaries not inlined; only touched files and neighbours inlined; highlights stored as flat number arrays with a shared capture table | `pnpm test:perf` asserts ≤ 5 MB for the 100-file fixture |
| Generation too slow (R25) | Medium | Parse once per blob; single `cat-file --batch` process | `pnpm test:perf` |
| Source code leaks via the review file | Medium | Files under `.hawat/`, git-excluded; nothing sent anywhere (Constitution 11) | "Review is git-ignored without touching .gitignore"; offline scenario asserts no network |
| Script injection through file content or PR title in the HTML | Medium | Model embedded as gzip in base64, which cannot end an element (ADR 0014); React renders text, never `dangerouslySetInnerHTML` | Unit test with `</script>` in content and title; lint rule `react/no-danger` |
| Status unreadable for colour-blind users | Medium | Four signals per status; tested palette (Constitution 14) | "Statuses never rely on colour alone"; palette unit test |
| `.git/info/exclude` edit conflicts with the user's own lines | Low | Append Hawat's two-line entry; clean removes only Hawat entries, and the file and `info/` only if Hawat created them | Clean scenario compares the file before and after |
| Plugin skill name differs from `/hawat:hawat` | Low | Verified in chunk 18; README and interface record the real name | "Review a PR from Claude Code" acceptance step |
| Visual details (layout spacing, tints, faint grey) look wrong in practice | Medium | Mockup `mockups/visuals.html`; values marked for review | Acceptance of chunks 12, 14, 16 includes a visual check by the user |
| Status colours indistinguishable without colour vision | Low | Lightness-separated palette (ΔL* ≥ 20) plus symbol, line style and label | Palette unit test; "Statuses never rely on colour alone" |
| Server-endpoint rule matches HTTP-client calls (false breaking) | Medium | Handler-argument and receiver-name rules (interface-change-model.md) | Unit tests with `axios.get('/api', config)` and `client.post('/x', body)` |
| Host refuses fetching by SHA | Low | Specific message; fixtures set `uploadpack.allowReachableSHA1InWant` | "Missing range commit is fetched"; unit test for the message |
| Hawat code changes without a version bump give the same fingerprint for different output | Low | `buildHash` over `src/` and `dist/viewer/` in the model | Unit test: changing a source file changes the fingerprint |
| Deeper shallow clone: a criss-cross history beyond the shallow boundary hides a better common commit | Low | Accepted (user): any common commit found is a real shared ancestor; stopping on boundary commits would refuse valid reviews | — |
