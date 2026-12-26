# 002: Risks

| Hazard | Likelihood | Control | Proven by |
|---|---|---|---|
| A normal name changes, so existing fingerprints change | Low | Only names with invalid bytes or `\x` plus two hex digits are coded | Golden tests unchanged |
| Import text happens to read like a coded name, drawing a false connection | Low | Text from files is matched on real names (design) | "Import text never matches a coded name" |
| Two files show under one name | Low | Reversible coding | Unit round-trip test; "Coded and literal names stay apart" |
| A path is opened without converting back, so the file is missed again | Medium | Conversion at the only places that reach disk or git (design table) | Current-work scenarios |
