# 18 review

| Finding | Result |
|---|---|
| R1: invocation name not verified or recorded | Partly fixed: `claude plugin validate` and `claude --plugin-dir plugin plugin details hawat` checked and recorded in `interface-claude-code.md` and the log; the typed command in a live session stays an acceptance step |
| R2: skill ignores exit 3 | Fixed: "any other exit code" |
| R3: skill drops "Couldn't open a browser" | Fixed: relayed with the skip line |
| R4: "path from stdout" doesn't fit `clean` | Fixed: "stdout" |
| R5: duplicate `node:fs` import | Fixed |

Review focus: `plugin/skills/hawat/SKILL.md` (`allowed-tools: Bash(hawat:*)` lets Claude run `hawat` with any arguments built from the user's words, relying on Claude Code's prefix matching to reject compound commands); README install steps; `README.md` says the viewer is a placeholder, to be removed when chunk 12 lands.
