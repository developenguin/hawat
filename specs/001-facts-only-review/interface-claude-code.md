# 001: Claude Code

## Install

```bash
git clone https://github.com/developenguin/hawat.git
cd hawat
pnpm install
pnpm add --global .
```

In Claude Code:

```
/plugin marketplace add <path to the clone>
/plugin install hawat@hawat
```

`README.md` documents these steps.

## Files

```
.claude-plugin/marketplace.json     marketplace "hawat" listing plugin "hawat" at ./plugin
plugin/.claude-plugin/plugin.json   name "hawat", version = package.json version
plugin/skills/hawat/SKILL.md        the skill
```

## Skill `hawat`

- Invocable as `/hawat:hawat [target]` and `/hawat:hawat clean` (Claude Code namespaces plugin skills as `/<plugin>:<skill>`, as the hex plugin's `/hex:shape` shows). Checked in chunk 18: `claude plugin validate` accepts both manifests, and `claude --plugin-dir plugin plugin details hawat` lists plugin `hawat` 0.0.0 with the skill `hawat`; the typed command in a live session is confirmed by the acceptance scenarios.
- Description triggers on requests for a Hawat review of a PR, range or the current work ("show me a Hawat review of PR 42", "hawat my branch").
- Instructions:
  1. Map the user's request to one CLI call: `hawat <target>` or `hawat clean`. A PR mentioned by number or URL becomes that target; "my branch", "my work", "my changes" or no target becomes no target. When the request is ambiguous, ask which PR or range.
  2. Run it with Bash. Do not pass `--no-open`; Hawat decides itself whether a browser can open.
  3. On exit 0, reply with stdout (the review path, or the summary of `hawat clean`), and stderr's "Not opening a browser here" or "Couldn't open a browser" line if present. Nothing else: no summary of the change (this feature has no AI annotations).
  4. On any other exit code, relay the message as-is.
  5. When `hawat` is not found, tell the user to run `pnpm add --global .` in their Hawat clone.
- Allowed tools: `Bash(hawat:*)`.

The skill holds no logic beyond mapping words to a target; the CLI does everything (Constitution 9, ADR 0004).
