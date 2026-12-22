# 11b log

- Opening: `open`, `xdg-open` or `cmd /c start ""`. Skip reasons are checked in this order: SSH session, cloud session, container, no display (Linux only). The CLI takes the environment variables and platform as inputs, so tests never open a browser.
- `--no-open` prints nothing about the browser.
- Test scenarios proven end to end through `runHawat` on fixture repositories; the PR scenarios use the fake `gh` already in the PR tests.
- Not verified: a real browser opening, Windows and macOS openers (unit-tested with a fake launcher), `clean` on a repository with prunable worktrees (missing folders are skipped).
- The browser opener starts detached with no pipes (`src/store/launch.ts`) and waits for its exit for at most 3 seconds: a browser that `xdg-open` starts inherits the pipes of `runCommand` and would keep `hawat` waiting until the browser closes. Unit-tested with `sh -c 'sleep 5 & exit 0'`; not tested with a real browser.
- Not handled: on Windows the path goes to `cmd /c start ""` unquoted, so a path with `&` or `^` can open wrongly.
- Split from chunk 11 after its review (line limit); stacked on chunk 11a. `--no-open` and the skip reasons are tested here; the two scenarios "No browser over SSH" and "No browser on request" lose `@wip` here.
- The reviewer's blocking finding on the opener (waiting for the browser through the pipes of `runCommand`) is fixed by `launchDetached`.
- The two scenarios are proven end to end through `runHawat` on a fixture repository with a range target: skipping and `--no-open` don't depend on the target. The test harness stubs `/.dockerenv`, so no test depends on the machine it runs on.
- Windows: `cmd /c start` parses its arguments, so a path with `& | < > ^ % "` could run part of itself or expand a variable. On Windows such a path is skipped with the reason "path has a character cmd.exe acts on" and the usual "Open the file above" line. No Windows machine was available: the check is a unit test of the guard, and the opener itself is still unrun on Windows and macOS.
- `windowsHide: true` on the detached opener: Node gives a detached child its own console window on Windows (documented), which would flash up.
