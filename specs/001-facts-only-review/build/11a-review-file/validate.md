# 11a validation

## Round 1

Pass: R1 to R7, R9, R11 (CLI side); scenarios SHA range, Missing range commit, PR URL, PR commits not yet local (HEAD, index and working tree now asserted), No target, On the base branch, Ignored files, Git-ignored, Clean, SSH, No browser on request, Retitled PR.

Fixed after the round: exclude removal after concurrent first runs on a file without a trailing newline (test added); "Short SHAs and branch names" keeps `@wip`; the template's line endings are normalised; "Unchanged work gives the same review file twice" added (R10).

Unverified: a real browser opening, the macOS and Windows openers, concurrent runs in separate processes.

This round covered chunk 11 before it was split; findings on the opener (R1, R7 of the review) belong to chunk 11b.
