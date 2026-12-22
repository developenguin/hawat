# 10 log

- Dependencies added with the approval already given: tree-sitter-html 0.23.2 and tree-sitter-css 0.25.0 (MIT; their runtime dependencies node-addon-api and node-gyp-build are already in the tree, MIT). `allowBuilds: false` for both, as for the other grammars; a frozen install exits 0.
- HTML and CSS now have grammars, so their files get highlights and parse errors like TS/JS files; a syntax error makes the file an other file.
- CSS rules: the entity name is the selector text, whitespace collapsed, prefixed by every enclosing at-rule and its prelude; a rule nested in a rule is named with its parent selector as context (`.card &:hover`).
- CSS contracts: class and id tokens come from `class_name` and `id_name` inside selectors (also in `:not()` and combinators); custom properties are declarations whose property starts with `--`, in any rule.
- HTML element entities and `html-id` contracts include `<script>` and `<style>` elements with an id; an empty `id=""` is ignored.
- HTML references: `src` of `script` and `href` of `link`, tag and attribute names case-insensitive. A query string or fragment is dropped before looking the file up.
- HTML resolution: relative to the HTML file's folder, a leading `/` also means that folder, `https:`, `//` and other URLs give no edge, no extension probing. CSS: relative to the CSS file, `/`-rooted gives no edge.
- Goldens: capture indices shifted because the HTML and CSS highlight queries add capture names (`tag.error` among them); the CSS fixture file also gains its contract. Nothing else changed.
- Neighbour HTML and CSS files are parsed like changed ones; an unparseable neighbour is an other file.
- Not handled: comments inside selectors stay in rule names, `@property --x` declares no custom-property contract, percent- and entity-encoded hrefs are looked up as written, and a `<link href>` of any `rel` gives an edge when the file exists.
