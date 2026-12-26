import { describe, expect, test } from "vitest";
import { resolveAsset, resolveFile, resolveImport } from "./resolve-import.ts";

const files = new Set([
  "src/app.tsx",
  "src/cart.ts",
  "src/util/index.ts",
  "src/legacy.js",
  "src/new.ts",
  "src/data.json",
  "lib/a.ts",
  "lib/b.ts",
  "shared/x.ts",
]);
const resolve = (specifier: string, options = {}) =>
  resolveImport(specifier, "src/app.tsx", files, options);

describe("relative specifiers", () => {
  test.each([
    ["./cart", "src/cart.ts"],
    ["./cart.ts", "src/cart.ts"],
    ["./util", "src/util/index.ts"],
    ["./legacy", "src/legacy.js"],
    ["./new.js", "src/new.ts"],
    ["./data.json", "src/data.json"],
    ["../lib/a", "lib/a.ts"],
    [".", undefined],
    ["./missing", undefined],
  ])("%s", (specifier, expected) => {
    expect(resolve(specifier)).toBe(expected);
  });

  test("an exact path beats an extension and an index file", () => {
    expect(resolveFile("a", new Set(["a", "a.ts", "a/index.ts"]))).toBe("a");
    expect(resolveFile("a", new Set(["a.ts", "a/index.ts"]))).toBe("a.ts");
  });
});

describe("packages, URLs and rooted paths have no edge", () => {
  test.each(["react", "@scope/pkg", "node:fs", "https://x/y.ts", "/abs/cart"])(
    "%s",
    (specifier) => {
      expect(resolve(specifier)).toBeUndefined();
    },
  );
});

const paths = (patterns: Record<string, string[]>, root = ".") => ({ paths: { patterns, root } });

describe("paths and baseUrl", () => {
  test("a wildcard alias", () => {
    expect(resolve("@/cart", paths({ "@/*": ["src/*"] }))).toBe("src/cart.ts");
  });

  test("the longest matching prefix wins", () => {
    const patterns = { "@/*": ["shared/*"], "@/lib/*": ["lib/*"] };
    expect(resolve("@/lib/a", paths(patterns))).toBe("lib/a.ts");
    expect(resolve("@/x", paths(patterns))).toBe("shared/x.ts");
  });

  test("an exact alias beats a wildcard", () => {
    expect(resolve("@", paths({ "*": ["shared/*"], "@": ["src/cart"] }))).toBe("src/cart.ts");
  });

  test("an exact alias beats a wildcard whose prefix is as long", () => {
    expect(resolve("a", paths({ "a*": ["lib/*"], a: ["src/cart"] }))).toBe("src/cart.ts");
  });

  test("an alias named like an Object property is no match", () => {
    expect(resolve("constructor", paths({ "@/*": ["src/*"] }))).toBeUndefined();
  });

  test("substitutions are tried in order; the first existing file wins", () => {
    expect(resolve("@/a", paths({ "@/*": ["nowhere/*", "lib/*", "src/*"] }))).toBe("lib/a.ts");
  });

  test("paths resolve from baseUrl, else from the declaring config's folder", () => {
    const patterns = { "~/*": ["*"] };
    expect(resolve("~/cart", { baseUrl: "src", paths: { patterns, root: "." } })).toBe(
      "src/cart.ts",
    );
    expect(resolve("~/cart", paths(patterns, "src"))).toBe("src/cart.ts");
  });

  test("baseUrl alone resolves bare specifiers; a failed alias falls back to it", () => {
    expect(resolve("cart", { baseUrl: "src" })).toBe("src/cart.ts");
    expect(
      resolve("cart", { baseUrl: "src", paths: { patterns: { "@/*": ["nowhere/*"] }, root: "." } }),
    ).toBe("src/cart.ts");
  });

  test("without configuration a bare specifier has no edge", () => {
    expect(resolve("cart")).toBeUndefined();
  });
});

test.each([
  ["a.css", "web/index.html", true, "web/a.css"],
  ["/main.ts", "web/index.html", true, "web/main.ts"],
  ["./a.css?v=1#x", "web/index.html", true, "web/a.css"],
  ["/main.ts", "web/index.css", false, undefined],
  ["//cdn.example/a.css", "web/index.html", true, undefined],
  ["https://cdn.example/a.css", "web/index.html", true, undefined],
  ["../a.css", "web/styles/b.css", false, "web/a.css"],
])("asset %s from %s (rooted is relative: %s) is %s", (specifier, importer, rooted, expected) => {
  const present = new Set(["web/a.css", "web/main.ts"]);
  expect(resolveAsset(specifier, importer, present, rooted)).toBe(expected);
});

test("import text connects to the real name it spells, inside unreadable folders too", () => {
  const present = new Set(["\\xE9/b.ts", "\\\\xE9.js", "caf\\xE9.ts", "\\xE9/a.css"]);
  expect(resolveImport("./b.ts", "\\xE9/a.ts", present, {})).toBe("\\xE9/b.ts");
  expect(resolveImport("./\\xE9.js", "main.ts", present, {})).toBe("\\\\xE9.js");
  expect(resolveImport("./caf\\xE9.ts", "main.ts", present, {})).toBeUndefined();
  expect(resolveAsset("a.css", "\\xE9/index.html", present, true)).toBe("\\xE9/a.css");
  expect(resolveAsset("\\xE9.js", "index.html", present, true)).toBe("\\\\xE9.js");
  expect(resolveImport("\\xE9.js", "main.ts", present, { baseUrl: "." })).toBe("\\\\xE9.js");
  const aliases = { patterns: { "@/*": ["./*"] }, root: "." };
  expect(resolveImport("@/\\xE9.js", "main.ts", present, { paths: aliases })).toBe("\\\\xE9.js");
});
