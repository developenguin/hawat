# 07 log

- Contracts are extracted in the same parse as entities and cached with them; changes are computed from the changed files' texts after the file comparison, so `describeChange` is untouched.
- Components are skipped here (a component named like an exported function is a component contract in the next chunk).
- Classes, types, interfaces and enums are not extracted yet; `export { Foo }` of such a local declaration produces nothing until then.
- `entityId` is set for function, variable and object contracts when an entity of the same name and a matching kind exists; default exports, namespaces and re-exports carry none.
- A `default` contract for `export default Foo` copies the local declaration's kind and form; an imported binding or any other expression is a `variable`, form `unspecified`.
- `export { x }` of an imported binding is a `re-export` named after the exported name with `from "<specifier>"`.
- Parameter names for breaking reasons are the head name, base name when removed; destructured parameters read `{…}` in reasons and `{a, b}` / `[a, b]` (bound names) in forms.
- A TypeScript `this` parameter is not a positional parameter.
- `export default X` of an imported or later-declared name is a contract named `default`, a `variable` with form `unspecified` unless X is a local function or variable.
- Contracts sort breaking first, then by path, kind and name (interface).
- A defaulted parameter counts as optional; its form is `name?: Type = …`.
- A function with overloads on either side skips the positional rules; only a removed signature is breaking.
- CommonJS (`module.exports = {…}` or an expression, `module.exports.a`, `exports.a`) is read in every JavaScript-language file (`.js`, `.cjs`, `.mjs`, `.jsx`), not by extension, because the extractor sees the language only. Decided with the user: built in this chunk.
- A renamed file's contracts are removed under the old path and added under the new path (identity includes the path).
