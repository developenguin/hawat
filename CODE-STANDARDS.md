# Code standards

Conventions the tools do not enforce. Lint, format and types are enforced by `pnpm check`.

## Language and runtime

- TypeScript in strict mode, ES modules, Node 26 LTS (`.nvmrc`).
- pnpm. Exact versions only (`saveExact` in `pnpm-workspace.yaml`); `pnpm-lock.yaml` is committed.
- Oxlint (type-aware) for linting, Biome for formatting only, `tsc --noEmit` for types.

## Principles

- Readability and clarity over everything else.
- Simple over smart.
- Descriptive, longer names instead of short names explained by comments.
- Comments only as a last resort: explain why, never what. No ticket references or history in comments.
- Separation of concerns, dependency injection and the SOLID principles.

## Code

- Pure functions for anything that feeds the change model. I/O at the edges.
- Sort every collection that ends up in output by a stable key. Never rely on filesystem, `Map` insertion from I/O, or `Promise.all` completion order.
- No `Date.now()`, `Math.random()`, absolute paths or environment lookups in core output (Constitution 2).

## Tests

| Level       | Tool                                 | Covers                                                                                                 |
| ----------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Unit        | Vitest                               | Pure functions: parsing, normalization, validation, grouping rules                                     |
| Integration | Vitest                               | Full pipeline on fixture git repos built by a script, compared to golden change models                 |
| Determinism | Vitest                               | Each integration case runs twice and must be byte-identical                                            |
| Viewer      | Playwright                           | Rendering, drill-down, keyboard operation, offline load                                                |
| Evals       | Separate suite, not in `checks.full` | AI annotation quality and stability on recorded change sets; run on any prompt, schema or model change |

- Fixture repos are generated from scripts, never committed as binary `.git` folders.
- Golden files change only with an explanation in the PR.

## Viewer UI

- AI annotations are visually distinct from facts and labelled as AI.
- Every element that represents code links to that code.
- No external resources: fonts, scripts and styles are inlined.
- Presentation and interaction quality come first. Keyboard operation and visible focus are best effort.

## Escalation

Even where governance bounds a choice, these are always asked:

- Adding any dependency, dev dependencies included. The proposal names the license of the package and of the runtime dependencies it pulls in, and whether it is compatible with Hawat's MIT license.
- Visual or interaction design beyond the approved design.

## Process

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
