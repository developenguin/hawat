# 05-detail

- The right column is named "Detail"; its code has its own "Code" part, closed until asked for.
- Link: `code=` replaces `tab=`, and `consumer=` opens a consumer's code. Older review files carry their own viewer, so old links keep working there.
- Opening or closing code on the selection made on load writes that selection to the link.
- An entity picked on the map shows its contract's detail and consumers, with code limited to the entity (design: Detail).
- Older browser tests press "Show code" before reading code; the tab-order test now includes consumers and "Hide code".

## Review and validation, round 1

- Fixed: a file that couldn't be parsed said "not tracked"; asking for a consumer's code twice did nothing the second time; code stayed in the link when a map switch dropped the selection; no browser test for a whole-module import; the legend now warns that a changed consumer is not necessarily updated (risk.md).
- Left: "Show code" and "Hide code" drop keyboard focus (keyboard is best effort).
- The user lowered the consumer list from 20 to 10 before "Show all"; unchanged consumers stay first.
- The offline test opens everything and timed out at 30 s in Firefox under load: it now gets three times as long.
