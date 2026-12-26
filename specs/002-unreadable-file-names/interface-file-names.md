# File names in the change model

Applies to every path the change model, the review and messages Hawat writes itself carry.

Each folder and file name in a path is handled on its own; `/` separates them.

A name is **coded** when it has bytes that are not valid UTF-8, or contains `\x` followed by two hex digits. To code it, in one pass:

- a literal backslash becomes `\\`
- a byte that is not part of a valid UTF-8 sequence becomes `\x` plus two uppercase hex digits
- everything else stays

Any other name is carried as it is.

To get the bytes back: a string containing `\x` plus two hex digits is coded, so `\\` becomes one backslash and `\xHH` becomes that byte; any other string is its own UTF-8 bytes.

| Name on disk (bytes) | Shown |
|---|---|
| `caf` `E9` `.txt` | `caf\xE9.txt` |
| `café.txt` in UTF-8 | `café.txt` |
| `a\b.txt` | `a\b.txt` |
| `\xE9.txt` (those characters) | `\\xE9.txt` |
| `a\` `E9` | `a\\\xE9` |
