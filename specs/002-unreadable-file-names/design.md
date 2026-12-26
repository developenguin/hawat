---
status: approved
---
# 002: Design

## Approach

Names are turned into their coded form once, where git output is read, and turned back into bytes only where a file is opened on disk or named to git. Everything between keeps using strings, so pairing, parsing, the change model and the viewer don't change.

```
git ls-tree / ls-files (bytes) → nameFromBytes → coded name (string) → pipeline → review
                                                      └→ nameToBytes → git hash-object, disk
```

New module `src/core/git/file-names.ts`:

- `nameFromBytes(bytes)` and `nameToBytes(name)`, per [interface-file-names.md](interface-file-names.md). Uses `isUtf8` from `node:buffer`.
- `nameFromText(folder, text)`: the path helper described below the table.

Changes at the edges:

| Where | Change |
|---|---|
| `commit-snapshot.ts`, `working-tree-snapshot.ts` | Split `-z` output on NUL bytes; decode each name with `nameFromBytes` |
| `working-tree-snapshot.ts` | `hash-object --stdin-paths` and disk access get `nameToBytes(name)` |
| `command-runner.ts`, `git-repository.ts` | Standard input accepts bytes |
| `file-system.ts` | Paths accept bytes; `readLink` returns bytes |
| `resolve-import.ts`, `tsconfig.ts` | Join paths named in file text with `nameFromText`; a path is coded once, where it is joined |

Text read from a file that names a path (imports, HTML and CSS references, tsconfig and jsconfig entries) means real names, not coded ones. It is joined to the real bytes of the folder it is read from, the result is coded, and that is looked up. So `./b.ts` connects inside an unreadable folder, the text `\xE9.js` still finds a file literally named that, and no text reaches an unreadable name it doesn't spell. One helper in `file-names.ts` does this for `resolve-import.ts` and `tsconfig.ts`; `build-graph.ts` only passes their results on. Wildcards in `include` compare with the coded name (spec, out of scope).

Symlink targets and the text passed to `hash-object --stdin` stay bytes too. Today both are decoded as UTF-8, so a link to a file with an unreadable name would show as changed when it isn't.

Tried on real input (git and Node on Linux): `git hash-object --stdin-paths` accepts raw name bytes, and `lstat`/`readFile` accept a byte path.

## Decisions

| Decision | Chosen | Alternatives | ADR |
|---|---|---|---|
| Include, stop or warn | Include | Stop with a message; review the rest and warn | [0015](../../docs/adr/0015-file-names-that-are-not-utf-8.md) |
| What is shown | Coded name | Guess Latin-1 and label it | 0015 |
| Which reviews | All | Current work only | 0015 |
| Name to bytes | Reversible from the string alone | Keep a lookup table from name to bytes | — |

## Interfaces

- [interface-file-names.md](interface-file-names.md)

## Data and migrations

The change model keeps its shape. Its paths differ only for names spec 002 R3 covers.

## Testing

| Level | Proves |
|---|---|
| Unit | R3: coding, decoding, round trip, no two names alike. `nameFromText`, `resolve-import.ts` and `tsconfig.ts`: a literal `\xE9.js`, HTML and CSS references, tsconfig entries in an unreadable folder |
| Integration on fixture repositories | R1, R2, R4, R5: current work and range |
| New golden change model for a range built through git alone, with a new, changed, removed and renamed unreadable name, and an unreadable folder with an import and a contract | R1, R2 |
| Existing golden tests, unchanged | R4 |

macOS and Windows refuse to create such files, so tests that write them to disk run on Linux only. Range tests build the commit through git alone.

## Known limits

A name containing a newline, or starting with `"`, is not handled by the current `hash-object --stdin-paths` call. This predates the spec and stays out of it.
