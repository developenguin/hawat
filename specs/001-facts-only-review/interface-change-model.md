# 001: Change model

The JSON document the pipeline produces and the viewer reads. Later features (AI annotations, PR sets) extend it; fields here keep their meaning.

## Shape

```ts
type ChangeModel = {
  schemaVersion: 1;
  hawatVersion: string;              // package.json version
  buildHash: string;                 // 12 hex, SHA-256 of Hawat's src/ and dist/viewer/
  fingerprint: string;               // 12 lowercase hex
  target: Target;
  files: FileChange[];               // sorted by path (head path, else base path)
  neighbours: NeighbourFile[];       // sorted by path
  graph: { base: ImportEdge[]; head: ImportEdge[] };   // each sorted by from, then to
  contracts: ContractChange[];       // sorted: breaking first, then by file, kind, name
  captures: string[];                // highlight capture names, sorted
};

type Target =
  | { kind: "pull-request"; number: number; title: string; url: string;
      base: Revision; head: Revision; local: false }
  | { kind: "range"; base: Revision; head: Revision; local: false }
  | { kind: "local"; base: Revision; head: { label: "working tree" }; local: true };

type Revision = { sha: string; label: string };      // full SHA; label per design (Resolve: Labels)

type FileStatus = "new" | "changed" | "removed" | "renamed";

type FileChange = {
  path: string;                      // head path; base path for removed files
  previousPath?: string;             // renamed only
  status: FileStatus;
  kind: "supported" | "other" | "lockfile" | "binary";
  language?: "typescript" | "tsx" | "javascript" | "html" | "css";   // supported only
  parseError?: true;                 // kind "other": supported extension, unparseable on either side (R23)
  notes: string[];                   // sorted: "line endings or byte order mark only", "mode 100644 → 100755"
  lines: { added: number; removed: number };          // 0/0 for binary
  base?: FileContent;                // absent for new, lockfile, binary
  head?: FileContent;                // absent for removed, lockfile, binary
  hunks: Hunk[];                     // empty for lockfile and binary
  entities: EntityChange[];          // empty unless kind "supported"; sorted by kind, name
};

type FileContent = { text: string; highlights: number[] };
// flat triples [start, end, captureIndex, start, end, captureIndex, …]; UTF-16 offsets into text;
// captureIndex points into ChangeModel.captures

type Hunk = { baseStart: number; baseLines: number; headStart: number; headLines: number;
              lines: string[] };     // each line prefixed " ", "+" or "-"; no "\ No newline" lines; a side without lines has start 1 and 0 lines (jsdiff's convention)

type EntityKind = "function" | "class" | "component" | "variable" | "type" | "interface"
                | "enum" | "default-export" | "element" | "rule" | "keyframes";

type EntityChange = {
  id: string;                        // `${path}#${kind}:${name}`
  kind: EntityKind;
  name: string;
  status: "new" | "changed" | "removed";
  base?: Range;                      // lines in base text, 1-based inclusive
  head?: Range;
};
type Range = { startLine: number; endLine: number };

type NeighbourFile = { path: string; kind: FileChange["kind"];
                      head?: FileContent;   // absent for lockfile and binary
                      language?: FileChange["language"] };

type ImportEdge = { from: string; to: string };      // repo paths; both ends are changed files or neighbours

type ContractKind = "function" | "class" | "variable" | "object" | "namespace" | "type"
                  | "interface" | "enum" | "component" | "re-export"
                  | "server-endpoint" | "client-endpoint" | "ui-route"
                  | "html-id" | "html-field-name" | "css-class" | "css-id"
                  | "css-custom-property" | "css-keyframes";

type ContractChange = {
  id: string;                        // `${path}#contract:${kind}:${name}`
  path: string;
  kind: ContractKind;
  name: string;                      // e.g. "formatPrice", "GET /api/cart", "/orders/:id", ".cart-row"
  status: "added" | "removed" | "changed";
  breaking: boolean;
  breakingReasons: string[];         // sorted; empty when not breaking
  before?: string;                   // normalised form, see rules
  after?: string;
  entityId?: string;                 // entity holding the contract, if any
  base?: Range;                      // source lines of the contract, for drill-down
  head?: Range;
};
```

All strings are as in the source, with line endings normalised to `\n`; paths that aren't valid UTF-8 are coded ([file names](../002-unreadable-file-names/interface-file-names.md)). Every sort compares UTF-8 bytes. No timestamps, absolute paths, user or machine data (Constitution 2).

## Contract rules

### Identity

A contract is identified by file path, kind and name. A changed path or name is a removal plus an addition. One file's contract appearing in another file (moved export) is a removal and an addition.

Duplicates merge into one contract: function overloads (one signature per line in the form), declaration merging, an HTML id or field name used more than once (radio groups), a selector or custom property declared in several rules, an endpoint or route registered more than once. Ranges then span first start to last end.

Names:

- Default export: `default`. Its form starts with the declared name when there is one (`function Foo(…)`).
- `export *`: kind `re-export`, name `*`; several in one file merge, form = their specifiers sorted, one per line. `export * as ns`: kind `re-export`, name `ns`.
- `export { a, b as c } from "x"`: one `re-export` per exported name (`a`, `c`), form `from "x"` (`from "x" as b` when renamed). `export { x }` of an imported binding: `re-export` with the import's specifier. `export { a as b }` of a local declaration: the declaration's kind and form under the exported name `b`.
- Anonymous default exports (`export default {…}`, `() => …`, `42`): kind by the initializer rules below, name `default`.
- Destructured exports (`export const {a, b} = obj`): one `variable` per bound name.
- CommonJS in `.js` and `.cjs`: `module.exports = { a, b }`, `module.exports.a = …` and `exports.a = …` give one contract per name, kind by the initializer rules; `module.exports = <expr>` gives `default`.
- CSS: every class and id token in a selector, inside `:not()` and other pseudo-classes too, is a contract.
- HTML and CSS names: `html-id` `#id`, `html-field-name` `[name=x]`, `css-class` `.c`, `css-id` `#id`, `css-custom-property` `--x`, `css-keyframes` the bare name.
- Exported `const`/`let`/`var`: kind by initializer: arrow or function expression → `function`; class expression → `class`; object literal (also with `as const` or `satisfies`) → `object`; else `variable`. A component (below) is kind `component`.

### Normalised form (`before`, `after`)

Whitespace runs collapse to one space; comments are dropped.

| Kind | Form |
|---|---|
| function | `name<T>(param: Type, opt?: Type = …): Return`, with a literal `…` for any default value and `?` on defaulted parameters; unannotated types are `unspecified`; overloads list their signatures, not the implementation's; a destructured parameter is written `{a, b}: Type`, a rest parameter `...name: Type` |
| class | head line `class Name<T> extends A implements B`, then members sorted by name except `private` and `#private` ones (`protected`, `static`, `readonly`, `abstract` written as prefixes), index signatures as `[key: K]`, one per line: `constructor(…)`, `static name…`, `get name(): T`, `set name(v: T)`, methods in function form, properties as `name: Type` |
| variable | declared type, or `unspecified` |
| object | sorted top-level keys of an object literal |
| namespace | sorted exported member names |
| type, interface | the type text; for interfaces and object types, a head line with type parameters and `extends` first, then members sorted by name, one per line; call, construct and index signatures are named `()`, `new()` and `[key: K]` for sorting |
| enum | sorted member names |
| component | props sorted by name, one per line: `name: Type` or `name?: Type` |
| re-export | `from "<specifier>"` |
| server-endpoint | `METHOD /path` |
| client-endpoint | `query /path` or `mutation /path`; path `dynamic` when not literal |
| ui-route | the full path |
| html-*, css-* | the name |

### Components

An exported function, arrow function or function expression with a PascalCase name whose body contains JSX, or the result of `memo(…)` or `forwardRef(…)` around one. Props come from the first parameter's type: an inline object type, or an `interface` or `type` declared in the same file. Without a type annotation, props are the names destructured in the first parameter, each `name: unspecified` (`name?: unspecified` when it has a default). Any other case (intersection, imported type, untyped non-destructured parameter) yields one pseudo-prop `(props): <type text or unspecified>`. A component is not also listed as a function contract.

### Endpoints and routes

- **Server endpoint**: a call `x.<method>(path, …, handler)` with `<method>` in `get post put patch delete options head all`, a first argument that is a string literal or substitution-free template literal starting with `/`, a last argument that is an arrow function, function expression or identifier, and a receiver not named `axios`, `http`, `https`, `fetch`, `ky`, `got`, `request`, `superagent`, `api` or `client` (common HTTP clients). Also `x.on("<METHOD>", path, handler…)`. Name: `METHOD path` (`all` → `ALL`). Prefixes from `route()`/`use()` are not composed.
- **Client endpoint**: an `endpoints` builder in `createApi({…})` or `injectEndpoints({…})`; each `name: builder.query(…)` or `builder.mutation(…)`. Path from `query: … => "<literal>"` or `query: … => ({ url: "<literal>" })`.
- **UI route**: `<Route path="…">` in JSX, and objects with a `path` property inside arrays passed to `createBrowserRouter`, `createHashRouter`, `createMemoryRouter`, `createStaticRouter` or `useRoutes` (directly, or through a `const` in the same file). Nested routes (`children`, nested `<Route>`) join paths as React Router does: `parent + "/" + child`, repeated slashes collapsed, a trailing slash removed except for `/`; a child path starting with `/` stands alone; a route without `path` (layout route) passes its parent's path to its children; `*` stays literal. Index routes and non-literal paths are skipped.

### Breaking

| Kind | Breaking when (reason text) |
|---|---|
| any | removed (`removed`) |
| function | Parameters compare by position; `<name>` is the parameter's name at head (base if removed), `{…}` for destructured, `...name` for rest. Parameter removed (`parameter <name> removed`); required parameter added (`required parameter <name> added`); optional parameter made required (`parameter <name> now required`); parameter type changed (`parameter <name> type changed`); return type changed (`return type changed`). Overloaded functions skip the positional rules: an overload signature removed is breaking (`overload removed`), other form changes are `changed` |
| class | public member removed (`member <name> removed`); a method or constructor breaking by the function rules, reason prefixed `member <name>: ` (for example `member save: parameter id removed`); property type changed (`member <name> type changed`) |
| variable | declared type changed (`type changed`) |
| object | key removed (`key <name> removed`) |
| namespace | member removed (`member <name> removed`) |
| type, interface | member removed (`member <name> removed`); optional member made required (`member <name> now required`); member type changed (`member <name> type changed`); for non-object types, text changed (`type changed`) |
| enum | member removed (`member <name> removed`) |
| component | prop removed (`prop <name> removed`); required prop added (`required prop <name> added`); prop made required (`prop <name> now required`); prop type changed (`prop <name> type changed`) |
| client-endpoint | kind changed (`kind changed`); path changed (`path changed`) |
| server-endpoint, ui-route, html-*, css-* | only removal (method or path change is a new name) |

Anything else that changes `before` → `after` is `changed`, not breaking. Unannotated types (`unspecified`) never produce type-change reasons.
