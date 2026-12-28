# Constitution

Non-negotiables. Each is checkable pass/fail.

1. **Deterministic core.** The same inputs (base and head SHAs or, for local work, file contents; PR metadata for PR targets; the Hawat build; repo config) produce a byte-identical change model on any machine. A test runs extraction twice and on golden fixtures.
2. **No environment in output.** Core output contains no timestamps, absolute paths, usernames, hostnames or locale-dependent values.
3. **AI never hides code.** Which code is shown, folded or omitted is decided by deterministic rules only. No AI output feeds those rules.
4. **Grounded AI.** Every AI claim cites at least one fact ID present in the change model. The validator rejects output that does not.
5. **Complete coverage.** Every changed hunk appears in exactly one group. The validator rejects output that does not.
6. **Facts and AI are distinguishable.** The viewer renders AI annotations visibly differently from facts, and every claim links to the code it is about.
7. **AI is optional.** Without a model, Hawat produces a complete facts-only review.
8. **Evals gate AI changes.** A change to a prompt, the AI output schema or the model passes the eval suite, including its stability metric, before merge.
9. **Harness-agnostic core.** Core code imports nothing specific to Claude Code or any other harness. Harness integrations live in adapters.
10. **Process-agnostic core.** Core code has no knowledge of Hex or any other process. Intent sources are plugins; a PR's own title and description are facts about the target, not an intent source.
11. **Local-first.** Hawat makes no network calls other than git remote operations, `gh` calls for a PR the user named, and the configured AI provider. No telemetry.
12. **Self-contained viewer.** The generated HTML loads no external resources and works offline.
13. **Pinned.** Dependencies are pinned to exact versions with a committed lockfile. Parser grammars are pinned and shipped with Hawat.
14. **One inclusive design.** There is one design for everyone: no colour-blind, high-contrast or other accessibility modes. It is designed to work without colour vision first; colour only adds to it. Colour is never the only carrier of meaning: every status also has a symbol, text label or line style. Text meets WCAG 2.2 contrast of 4.5:1 and non-text markers 3:1, in light and dark mode. The status colours for breaking, new and changed stay distinguishable without any colour vision (lightness differs by at least 20 L* between each pair) and under simulated protanopia, deuteranopia and tritanopia. Neutral statuses (removed, renamed, unchanged) share one faint grey, at least 20 L* from those colours and allowed below 3:1, because their symbol and label, drawn in the text colour, carry the meaning.
