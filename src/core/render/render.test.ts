import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { runInNewContext } from "node:vm";
import { join } from "node:path";
import { expect, test } from "vitest";
import { buildChangeModel } from "../model/build-model.ts";
import type { ChangeModel, Target } from "../model/change-model.ts";
import { loadBundle, render } from "./render.ts";

const pullRequest: Target = {
  kind: "pull-request",
  number: 42,
  title: "</script><script>alert(1)</script> <!-- & $& {{js}}",
  url: "https://github.com/a/b/pull/42",
  base: { sha: "b".repeat(40), label: "master" },
  head: { sha: "c".repeat(40), label: "feature" },
  local: false,
};

const modelOf = (target: Target): ChangeModel =>
  buildChangeModel({
    hawatVersion: "1.0.0",
    buildHash: "aaaaaaaaaaaa",
    target,
    files: [],
    captures: [],
    neighbours: [],
    graph: { base: [], head: [] },
    contracts: [],
  });

const embeddedModel = (html: string): unknown => {
  const match = /<script type="application\/json" id="hawat-model">(.*?)<\/script>/s.exec(html);
  return JSON.parse(match?.[1] ?? "null");
};

test("the model survives a title that tries to end the script element", () => {
  const model = modelOf(pullRequest);
  const html = render(model, { css: "", js: "" });
  expect(html.match(/<\/script/gi)).toHaveLength(2);
  expect(embeddedModel(html)).toEqual(JSON.parse(JSON.stringify(model)));
});

test("the bundle cannot end its element, and values are inserted as written", () => {
  const html = render(modelOf(pullRequest), {
    css: "a::after { content: '</STYLE><b>' } /* $& $1 {{model}} */",
    js: "const a = '</Script>'; const b = '<!--<script>'; const c = '$& {{css}}';",
  });
  expect(html.match(/<\/style/gi)).toHaveLength(1);
  expect(html).toContain("content: '<\\/style><b>'");
  expect(html).toContain(
    "const a = '<\\/script>'; const b = '\\x3C!--<script>'; const c = '$& {{css}}';",
  );
  expect(html).toContain("/* $& $1 {{model}} */");
});

test("the same input gives the same bytes", () => {
  const model = modelOf(pullRequest);
  expect(render(model, { css: "a", js: "b" })).toBe(render(model, { css: "a", js: "b" }));
});

test("a missing viewer bundle stops with the viewer-not-built message", () => {
  const root = mkdtempSync(join(tmpdir(), "hawat-render-"));
  try {
    expect(() => loadBundle(root)).toThrow(
      "Hawat's review page hasn't been built yet. Run pnpm install in your Hawat clone to build it.",
    );
    mkdirSync(join(root, "dist", "viewer"), { recursive: true });
    writeFileSync(join(root, "dist", "viewer", "viewer.js"), "1");
    expect(() => loadBundle(root)).toThrow("review page hasn't been built");
    writeFileSync(join(root, "dist", "viewer", "viewer.css"), "2");
    expect(loadBundle(root)).toEqual({ css: "2", js: "1" });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("escaping <!-- in the script keeps strings, regular expressions and templates meaning the same", () => {
  const source = "['<!--', /<!--/u.test('<!--'), `<!--${1}`].join('|')";
  const { js } = { js: source };
  const html = render(modelOf(pullRequest), { css: "", js });
  const escaped = /<script>(.*?)<\/script>\n<\/body>/s.exec(html)?.[1] ?? "";
  expect(escaped).not.toContain("<!--");
  expect(runInNewContext(escaped)).toBe(runInNewContext(source));
});
