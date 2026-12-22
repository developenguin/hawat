# 11a log

- Branched from master: the chunk depends only on merged chunks (02b, 03b, 04b). Independent of the open PRs for chunks 09, 10 and 10b.
- `render` fills `src/core/render/template.html`. The bundle's script also has `<!--` escaped to `\x3C!--`; the design listed only `</script` and `</style`. Without it `<!--<script>` in a bundle can keep the script element from ending. `\x3C` keeps its meaning in strings, regular expressions (also with the u flag) and templates; tested by running the escaped source. `design.md` is updated.
- A case-insensitive match of `</style` or `</script` is replaced by the lowercase escape, as the design says.
- The placeholder viewer is `src/viewer-placeholder/viewer.js` (header fields as text, no markup) and an empty `viewer.css`. `scripts/prepare-viewer.ts` copies them to `dist/viewer/`; `package.json` `prepare` runs it, and a Vitest global setup runs it too, so tests never meet a missing or stale bundle.
- `loadBundle` runs before the repository is read for a review, after the repository check: a missing bundle stops with the viewer-not-built message before any review work. `hawat clean` and `--help` don't need it.
- Store: `<worktree root>/.hawat/reviews/<name>.html`, written beside its name as `.<name>.<pid>.<n>.tmp` and renamed. The exclude entry is `# hawat` plus `/.hawat/`, with a parenthesised list of what Hawat created (`created file`, `created info folder`, `added newline`) so `clean` can undo it byte for byte. The entry goes into the common git directory's `info/exclude`; the entry is written before `.hawat/` is created.
- Concurrent runs may both append the entry; `clean` removes all of them. Appends use `appendFile`, so two writers never overwrite each other.
- `clean` also deletes `.hawat/` in every worktree from `git worktree list --porcelain` (paths with line breaks aren't supported) and prints `the .hawat exclude entry` last, whatever the count of entries removed.
- "Short SHAs and branch names" keeps `@wip`: the model half (labels, full SHAs) is tested here, the header and hover are chunk 12.
- The template is read with line endings normalised to `\n`, so a checkout that converts them doesn't change the review bytes.
- An exclude entry that added a newline takes that newline with it on removal, so two concurrent first runs on a file without a trailing newline are undone byte for byte.
- Chunk 11 was split in two after its review: the browser opening (opener, launcher, `--no-open`, skip reasons) is chunk 11b, so each PR stays within the line limit. Its review and validation covered both parts; `review.md` says which finding belongs where.
- `--no-open` is accepted and has no effect until chunk 11b.
