import { expect, test } from "vitest";
import { contractChanges } from "./compare-contracts.ts";
import { fileOf, parsers } from "./fixtures.ts";

const html = (base: string, head: string) =>
  contractChanges([fileOf(base, head, { language: "html", path: "index.html" })], parsers);
const css = (base: string, head: string) =>
  contractChanges([fileOf(base, head, { language: "css", path: "styles/cart.css" })], parsers);
const rows = (changes: ReturnType<typeof css>) =>
  changes.map(({ kind, name, status, breaking }) => [kind, name, status, breaking]);

test("CSS selector removed: the class is removed and breaking", () => {
  expect(
    rows(
      css(".cart-row { color: red } .cart-row--active { color: blue }", ".cart-row { color: red }"),
    ),
  ).toEqual([["css-class", ".cart-row--active", "removed", true]]);
});

test("HTML and CSS names: ids, custom properties and keyframes are removed or renamed", () => {
  expect(rows(html('<form id="checkout-form"></form>', "<form></form>"))).toEqual([
    ["html-id", "#checkout-form", "removed", true],
  ]);
  expect(
    rows(
      css(
        ":root { --cart-gap: 1px } @keyframes pulse { from { opacity: 0 } }",
        ":root { --cart-spacing: 1px }",
      ),
    ),
  ).toEqual([
    ["css-custom-property", "--cart-gap", "removed", true],
    ["css-keyframes", "pulse", "removed", true],
    ["css-custom-property", "--cart-spacing", "added", false],
  ]);
});

test("every class and id token counts, also inside pseudo-classes and combinators", () => {
  const names = css("", "a.b:not(.c) > #d, .e::before { color: red }").map(({ name }) => name);
  expect(names).toEqual([".b", ".c", ".e", "#d"]);
});

test("form field names count for input, select and textarea only; duplicates merge", () => {
  const changes = html(
    "",
    '<input name="a"><select name="b"></select><textarea name="c"></textarea><div name="d"></div>\n<input type="radio" name="r"><input type="radio" name="r">',
  );
  expect(changes.map(({ name }) => name)).toEqual(["[name=a]", "[name=b]", "[name=c]", "[name=r]"]);
  expect(changes.at(-1)?.head).toEqual({ startLine: 2, endLine: 2 });
});

test("a change that only edits a rule's declarations lists no contract changes", () => {
  expect(css(".a { color: red }", ".a { color: blue }")).toEqual([]);
});

test("html ids link to their element entities and keyframes to theirs", () => {
  expect(html("", '<p id="x"></p>')[0]?.entityId).toBe("index.html#element:#x");
  expect(css("", "@keyframes k { from { opacity: 0 } }")[0]?.entityId).toBe(
    "styles/cart.css#keyframes:k",
  );
});
