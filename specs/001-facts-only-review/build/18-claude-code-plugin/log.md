# 18 log

- Stacked on 11b: the skill only maps words to the CLI as it is after 11b (opening included).
- Layout as interface-claude-code.md: marketplace `hawat` at `.claude-plugin/marketplace.json` listing plugin `hawat` at `./plugin`; `plugin/.claude-plugin/plugin.json`; `plugin/skills/hawat/SKILL.md`.
- The plugin version is `0.0.0`, the package version; a test keeps them equal.
- `claude plugin validate` accepts the marketplace and the plugin (run by hand, not part of `pnpm check`).
- The skill takes the user's arguments through `$ARGUMENTS` and has `argument-hint`.
- Invocation name: Claude Code namespaces plugin skills as `/<plugin>:<skill>`, so `/hawat:hawat` (checked against how the `hex` plugin's skills are named: `/hex:shape`); not exercised in a live Claude Code session here; the three `@acceptance` scenarios stay `@wip` until the user confirms them.
- README has install, use and contributor sections; the viewer is named a placeholder until the viewer chunks land. `pnpm test:setup` is left out of the contributor table until Playwright arrives (chunk 12).
