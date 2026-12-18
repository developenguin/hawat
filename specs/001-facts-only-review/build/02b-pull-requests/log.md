# 02b log

- "PR not open" suggests `<base>...<head>` with full SHAs for merged and closed PRs: a short SHA or `<merge>^1` isn't fetched, so the suggestion would fail on a clone without the commits (review round 2 R1).
- A failing `gh auth status` whose output shows a connection error means GitHub is unreachable, not "not signed in": `gh auth status` checks the token online (design gh failures, refined).
- Remote match accepts the configured URL or the `insteadOf`-rewritten one (design Remote choice: get-url alone misses remotes rewritten to aliases or mirrors).
- PR fetch requests only the SHAs missing locally (design Fetch).
- `gh pr view` JSON is validated field by field before use (trust boundary).
- PR numbers above nine digits are invalid targets: larger ones exceed what `gh` and GitHub accept, and the number becomes a ref path (01a review R4).
- Fake `gh` is an injected `CommandRunner` instead of a script on `PATH` (build-plan note 02: same effect, no PATH mutation; design: every I/O dependency injected).
- design.md, interface-cli.md and build-plan updated for these decisions (review R2).
- A PR commit the remote lacks (force-pushed after lookup, or a mirror) is a fetch failure naming the commit, exit 1 (review R1).
- `error connecting to` added to the gh unreachable patterns: what `gh` prints offline.
- A PR URL from `gh` outside github.com is an internal error (design: github.com only).
