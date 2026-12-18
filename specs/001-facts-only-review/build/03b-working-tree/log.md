# 03b log

- `collectFileChanges` now takes two `Snapshot`s (entries, bytes by id, a phrase for progress lines), so commits and the working tree share it. Range progress is unchanged.
- Working-tree paths come from `ls-files --cached --others --exclude-standard` minus `--deleted` minus `.hawat/` (design Snapshots). Paths are listed and hashed from the repository root; a path containing a newline would break `hash-object --stdin-paths` (accepted: no requirement covers it).
- Symlink target text is hashed with `hash-object --stdin` so its id matches git's blob for the same link (renames pair by id and mode, ADR 0009). A link target that isn't valid UTF-8 isn't supported (passed through a string).
- An untracked nested repository is an other file with text `Untracked nested repository`; it carries the submodule mode `160000` so it is never classed by its name.
- Entries that are neither files nor symlinks nor gitlinks (fifos, sockets) are skipped.
- Unreadable regular files stop the run before hashing (`isReadable`); a read failure after that is the same message.
- Local review is marked `kind: "local"`, `local: true`; its head has no SHA (interface-change-model).
- "Nothing to review" for a clean no-target run prints `between HEAD and working tree` (labels per design); the scenario's "no commits since its base" case differs only in the base label, which 03a tests.
- Bytes are keyed per entry, not per git id: working-tree files with the same cleaned id (CRLF vs LF under `* text`) can differ on disk.
- A file missing on disk but in the index (skip-worktree, sparse checkout) keeps its index blob; a tracked file whose id changes only through a filter appears as `changed` with no hunks (the design reads such files from disk as-is).
