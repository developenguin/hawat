# 03a validation

## Round 1

All requirements, the scenario "Default branch unknown", the design's no-target rules and the message text pass.

| Finding | Result |
|---|---|
| Detached HEAD with `<remote>/HEAD` unset gave "default branch unknown" | Fixed with R2; logged |
| `ResolvedCurrentWork` lacks `kind: "local"` and uses `commit` not `sha` | Accepted: internal type; the model target is built in 03b |
| Missing-branch path untested | Fixed with R3 |
| Not verified: a real remote whose HEAD was set by clone; non-UTF-8 branch names | Open |
