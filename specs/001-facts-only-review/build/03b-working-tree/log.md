# 03b log

- `collectFileChanges` now takes two `Snapshot`s (entries, bytes by id, a phrase for progress lines), so commits and the working tree share it. Range progress is unchanged.
- Working-tree paths come from `ls-files --cached --others --exclude-standard` minus `--deleted` minus `.hawat/` (design Snapshots). Paths are listed and hashed from the repository root; a path containing a newline would break `hash-object --stdin-paths` (accepted: no requirement covers it).
- Symlink target text is hashed with `hash-object --stdin` so its id matches git's blob for the same link (renames pair by id and mode, ADR 0009). A link target that isn't valid UTF-8 isn't supported (passed through a string).
- An untracked nested repository is a regular-mode (`100644`) other file with text `Untracked nested repository`; a directory named like a supported file (`x.ts/`) would be classed by its extension. No requirement covers it.
- Entries that are neither files nor symlinks nor gitlinks (fifos, sockets) are skipped.
- Unreadable regular files stop the run before hashing (`isReadable`); a read failure after that is the same message.
- Local review is marked `kind: "local"`, `local: true`; its head has no SHA (interface-change-model).
- "Nothing to review" for a clean no-target run prints `between HEAD and working tree` (labels per design); the scenario's "no commits since its base" case differs only in the base label, which 03a tests.
