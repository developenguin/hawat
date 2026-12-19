# 0011: Playwright for the viewer, no CI yet

Status: accepted

## Context
Spec 001 needs real-browser behaviour (R8) and cross-machine determinism (R9). A cross-OS CI matrix was declined for now.

## Decision
- @playwright/test (Apache-2.0) runs viewer tests headless in Chromium and Firefox, inside `pnpm check`. WebKit is not run (decided with the user in chunk 12); add it as a Playwright project and `pnpm test:setup` if that changes.
- Cross-machine determinism is tested on one machine by varying everything a machine can vary: timezone, locale, working directory, git `core.autocrlf`, user git config and run order.

## Consequences
- OS-specific differences (path separators, file systems) are argued, not proven.
- Adding CI later needs no design change.
