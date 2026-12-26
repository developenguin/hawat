# 002: Release

Version: 0.1.0 → 0.1.1. Bug fixes only.

## Release notes

- Files whose names aren't valid UTF-8 (an old Latin-1 `café.txt`, for example) are now reviewed; they show as `caf\xE9.txt`. Before, a current-work review left them out and could report no changes.
- The change map can be dragged, and zooms far enough to read on large changes. Zooming goes towards the pointer.

## Before deploying
Nothing. Update as the README describes. Checked in an empty home folder: install, update from 0.1.0, and adding the Claude Code plugin.

## Retro

| What happened | Cause |
|---|---|
| Dragging the map barely moved it, and it couldn't zoom to readable size, in 0.1.0 | No test dragged or zoomed, and the visual check was still open at release |
| The map on PR #35 was unreadable and clicking went blank in the app preview | Hawat hadn't been used on a real pull request before release |
| The map fix took four review rounds, each finding a new case | It was built inside another PR, with no brief saying what happens to zoom and position |
| Two new tests passed with the code they guard broken | Tests written after the code were never seen to fail |
| Design promised unit tests that weren't written | The build didn't go through the design's testing table |

| Proposed governance change | Document | Accepted |
|---|---|---|
| Before a release, make a Hawat review of its pull request and use it: select, drag, zoom | PROCESS, Working rules | Not chosen |
| A test added after the code is checked by breaking that code | PROCESS, Working rules | Not chosen |

## Lessons about hex
- A bug fix added to an open PR skips the short lane's brief; hex could require one for it.
- The build stage could check off the design's testing table before review.
