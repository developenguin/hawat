# 18 log

- Stacked on 11b: the skill only maps words to the CLI as it is after 11b (opening included).
- Layout as interface-claude-code.md: marketplace `hawat` at `.claude-plugin/marketplace.json` listing plugin `hawat` at `./plugin`; `plugin/.claude-plugin/plugin.json`; `plugin/skills/hawat/SKILL.md`.
- The plugin version is `0.0.0`, the package version; a test keeps them equal.
- `claude plugin validate` accepts the marketplace and the plugin (run by hand, not part of `pnpm check`).
- The skill takes the user's arguments through `$ARGUMENTS` and has `argument-hint`.
- Invocation name: Claude Code namespaces plugin skills as `/<plugin>:<skill>`, so `/hawat:hawat` (as the `hex` plugin's `/hex:shape`). Checked with the Claude CLI: `claude --plugin-dir plugin plugin details hawat` loads plugin `hawat` 0.0.0 with one skill `hawat`. The typed command was not run in a live session here: the three `@acceptance` scenarios stay `@wip` until the user confirms them. "Same result from the terminal": the skill runs the same `hawat 42` call, so its bytes are the CLI's; no separate test.
- README has install, use and contributor sections; the viewer is named a placeholder until the viewer chunks land. `pnpm test:setup` is left out of the contributor table until Playwright arrives (chunk 12).
