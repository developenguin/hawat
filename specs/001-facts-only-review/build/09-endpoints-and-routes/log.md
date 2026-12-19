# 09 log

- Endpoints and routes are found anywhere in a TS/JS file (not only exported declarations) by walking the whole tree; the same call registered twice is one contract spanning both.
- A client endpoint keeps its kind (`query`/`mutation`) in `type` and its path in `members[0]` of the extracted contract; breaking is `kind changed` and `path changed`, both reported when both change.
- A client endpoint's path is read from `query: () => "<literal>"` or `query: () => ({ url: "<literal>" })`, template literals without substitutions included; anything else is `dynamic`. The builder is the first parameter of `endpoints`; calls on other receivers are ignored.
- Server endpoints: the receiver check uses the identifier, or the last property of a member chain (`this.api` is `api`); a handler identifier counts; a first argument that is not a literal starting with `/` is skipped.
- Route objects are read from arrays passed to a router factory, directly or through a same-file `const`, also with `as`/`satisfies`; `Route` elements are read wherever they appear, nested ones joined to their parent, and wrapper elements (`Routes`, fragments, `Suspense`) are transparent.
- A route with a non-literal path is skipped together with its children (the full path is unknown); an index route adds none but its siblings are unaffected.
- A `Route` named differently or imported under another name is not recognised.
