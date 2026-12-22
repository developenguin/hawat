# 12 review

| Finding | Result |
|---|---|
| R1 (block): no message pointing at `pnpm test:setup` for a missing browser | Fixed: the Playwright global setup checks both executables |
| R2: `--with-deps` dropped without a record | Logged: my decision, needs root; the design says so |
| R3: pane resizing owned by no chunk | Assigned to chunk 17 in `build-plan.md` |
| R4: only one of seven legend meanings tested | Fixed: every label and meaning is checked |
| R5: dead `mkdirSync` | Fixed |
| R6: CLI test asserts only the embedded CSS | Accepted: the Playwright tests run the JavaScript |
| R7, R8: redundant selector and prop type | Fixed |
| R9: `aria-label` on a bare span | Fixed: `role="img"` |
| R10: header lines may share a row on wide windows | Left for the user's visual check |
| R11: offline test is shell-only | Noted in `build-plan.md` for chunk 17 |

Review focus: `vite.config.ts` and `scripts/prepare-viewer.ts` (the build every test and `pnpm install` run); `test/viewer/global-setup.ts`; new dependencies, including Vite's MPL-2.0 `lightningcss` (build time only).
