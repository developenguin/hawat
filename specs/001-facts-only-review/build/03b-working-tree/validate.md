# 03b validation

## Round 1

R10, R24 (nothing to review, conflict, unreadable file), the scenario "Nothing to review", the design's working-tree rules (paths, modes, symlinks, submodules, nested repositories, filters), the `FileSystem` injection and the local target shape all pass.

Untested gaps noted: a modified or removed tracked submodule; a read failure after the readability check; "nothing to review" on a feature branch end to end (03a tests its comparison point).
