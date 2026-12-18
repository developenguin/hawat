# 01b log

- Range runs print the "Reading N files …" progress line, then stop with "Writing review files isn't available in this version of Hawat yet." until chunk 11 (interface-cli Output: progress lines are informative).
- `a..b` resolves sides only; merge-base runs for `a...b` alone (design Resolve: git's meaning).
- Shallow check runs only when merge-base finds nothing, so non-shallow repositories get "no common history" (design Resolve).
- Paths sorted by UTF-8 bytes in `src/core/sorting.ts` (design Model: every string sort compares UTF-8 bytes).
- Fixture commits use fixed author, committer, dates and an empty global config, so fixture SHAs are stable (CODE-STANDARDS Tests).
- Symlink and submodule text, decoding and filtering gitlinks before `cat-file` come with chunk 04 (build plan 04: decoding, file pairing); 01b lists entries and reads blobs (validation).
- Non-UTF-8 path bytes are decoded lossily for now; chunk 04 decides (review R5).
- User approved: symlink and submodule text to chunk 04; deeper-shallow merge-base control to chunk 02 (review round 3).
