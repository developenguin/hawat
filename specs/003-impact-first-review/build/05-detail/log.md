# 05-detail

- The right column is named "Detail"; its code has its own "Code" part, closed until asked for.
- Link: `code=` replaces `tab=`, and `consumer=` opens a consumer's code. Older review files carry their own viewer, so old links keep working there.
- Opening or closing code on the selection made on load writes that selection to the link.
- An entity picked on the map shows its contract's detail and consumers, with code limited to the entity (design: Detail).
- Older browser tests press "Show code" before reading code; the tab-order test now includes consumers and "Hide code".
