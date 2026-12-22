# 10b validation

## Round 1

Pass: HTML and CSS never unparseable, TS/JS unchanged, references read from text the grammars flag, contract names and merging, template and script elements, dependencies pinned with licences listed, goldens unchanged.

Fail, fixed: custom property in an at-rule nested in a rule (test added). Unverified: a selector css-tree cannot parse gives no class or id contracts (logged); no cross-machine determinism test for the new parsers beyond the existing suite.
