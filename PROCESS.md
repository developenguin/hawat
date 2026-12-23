# Process

How work is done. How code is written is in `CODE-STANDARDS.md`.

## Escalation

Even where governance bounds a choice, these are always asked:

- Adding any dependency, dev dependencies included. The proposal names the license of the package and of the runtime dependencies it pulls in, and whether it is compatible with Hawat's MIT license.
- Visual or interaction design beyond the approved design.

## Working rules

- A library or tool is tried on real input before a design that uses it is approved.
- A size or speed budget is measured as soon as something can be measured against it.
- A new test is seen to fail once before it is trusted.
- Every known limit is listed in the PR's "Decisions made without you", not only in the build log.
- Before a release, the README's install and update steps are run in an empty home folder.

## Git

- Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`, `refactor:`).
- Meaningful commits; each one builds and passes `pnpm check`.
- PRs merge with a merge commit. No squash, no rebase-merge.
- PRs stay at or under 1000 added lines, lockfile and golden files excluded. The limit is temporarily raised from 500 for the startup phase; it returns to 500 when the user says so.

## Release

Install from source; no package is published. Releases are git tags with semver once there is a first usable version.
