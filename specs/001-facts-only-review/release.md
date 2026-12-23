# 001: Release

Version: 0.0.0 → 0.1.0, the first usable version (PROCESS, Release). Below 1.0 because the acceptance scenarios and the visual check are still open and testing on real projects starts now.

## Release notes

Hawat 0.1.0 turns a pull request, a range of commits or your unfinished work into one offline web page that shows what the change means.

- Lists changed promises to other code (props, signatures, types, endpoints, routes, HTML and CSS names), breaking ones first.
- Maps the changed files, what they import and what imports them.
- Opens the diff, before and after of anything you select.
- Reads TypeScript, JavaScript, HTML and CSS; other files get a plain diff.
- Runs from the terminal (`hawat`) or Claude Code (`/hawat:hawat`).
- Same change and Hawat version, same review. No AI, nothing uploaded.

Known limits: tested on Linux with Chromium and Firefox only; see the README for the rest.

## Before deploying
Nothing to migrate. Install from source; the README has the steps.

## Retro

| What happened | Cause |
|---|---|
| The README and the Claude Code skill gave an install command that fails (found while preparing this release) | Install steps were never run; a test only checked that the text named the command |
| Several checks passed without testing anything (language change, browser checks on a page not yet drawn, a search of compressed text) | A new check was not seen to fail first |
| The HTML and CSS grammars rejected valid input, found in chunk 10 (ADR 0012) | The library was chosen without trying real input |
| The review file was 11 MB against a 5 MB budget, found in the last chunk | The budget was first measured at the end |
| A current-work file whose name isn't UTF-8 is left out (R17); noted in chunk 04b's log as covered by no requirement | A known limit stayed in a build log instead of reaching the user |

| Proposed governance change | Document | Accepted |
|---|---|---|
| Before a release, run the README's install and update steps in an empty home folder | PROCESS, Working rules | Yes |
| See a new test fail once before trusting it | PROCESS, Working rules | Yes |
| Try a library or tool on real input before the design that uses it is approved | PROCESS, Working rules | Yes |
| Measure a size or speed budget in the first chunk that produces the thing | PROCESS, Working rules | Yes |
| A known limit goes into the PR's "Decisions made without you", not only the build log | PROCESS, Working rules | Yes |

## Lessons about hex
- Process rules had no document of their own and ended up in CODE-STANDARDS. Fixed: hex now has `PROCESS.md`.
- Shaping could plan budget measurements into the first chunk that can take them.
- The build loop could require every "known limit" in a log to appear in the PR.
- The release stage could run the project's install steps in an empty home folder.
