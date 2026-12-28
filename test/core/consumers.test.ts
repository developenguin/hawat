import { afterAll, expect, test } from "vitest";
import {
  buildFixtureRepository,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { modelOf } from "../fixtures/model-helper.ts";

afterAll(removeTemporaryDirectories);

const sides = (consumers: { path: string; side: string }[]) =>
  Object.fromEntries(consumers.map(({ path, side }) => [path, side]));

const lines = (startLine: number) => [{ startLine, endLine: startLine }];

const repository = buildFixtureRepository([
  {
    files: {
      "src/money.ts": "export const format = (a: number) => a;\nexport const other = 1;\n",
      "src/gone.ts": "export const gone = 1;\n",
      "src/index.ts": 'export * from "./money";\n',
      "src/far.ts": 'import { format } from "./index";\n',
      "src/unrelated.ts": 'import { other } from "./index";\n',
      "src/adapted.ts": '// a\nimport { format } from "./money";\n',
      "src/dropped.ts": 'import { format } from "./money";\n',
      "src/trimmed.ts": 'import { format, other } from "./money";\n',
      "src/stale.ts": 'import { gone } from "./gone";\n',
      "page.html": '<link href="look.css" rel="stylesheet">\n',
      "look.css": ".a {}\n",
      "src/old-consumer.ts": '// keep\n// keep\nimport { other } from "./money";\n',
      "src/switched.ts": 'import * as gone from "./gone";\n',
      "src/narrowed.ts": 'import * as money from "./money";\n',
      "src/twice.ts":
        'import { format } from "./money";\nimport { format as again } from "./index";\n',
      "src/barrel.ts": 'export * from "./money";\n',
      "src/through.ts": 'import { other } from "./barrel";\n',
    },
  },
  {
    branch: "feature",
    files: {
      "src/money.ts": "export const format = (a: string) => a;\nexport const other = 1;\n",
      "src/gone.ts": null,
      "src/adapted.ts": '// b\n\nimport { format } from "./money";\n',
      "src/dropped.ts": "export {};\n",
      "src/trimmed.ts": 'import { other } from "./money";\n',
      "look.css": ".b {}\n",
      "src/old-consumer.ts": null,
      "src/new-consumer.ts": '// keep\n// keep\nimport { other } from "./money";\n',
      "src/switched.ts": 'import { gone } from "./gone";\n',
      "src/narrowed.ts": 'import { other } from "./money";\n',
      "src/barrel.ts": "export const added = 1;\n",
    },
  },
]);

test("consumers of changed contracts and files", async () => {
  const model = await modelOf(repository, "master..feature");
  const contract = (name: string) => model.contracts.find((found) => found.name === name);
  const file = (path: string) => model.files.find((found) => found.path === path);

  const format = contract("format")?.consumers ?? [];
  expect(format.find((found) => found.path === "src/narrowed.ts")?.side).toBe("base");
  expect(format.find((found) => found.path === "src/twice.ts")?.lines).toEqual([
    ...lines(1),
    ...lines(2),
  ]);
  const star = model.contracts.find(
    (found) => found.path === "src/barrel.ts" && found.kind === "re-export" && found.name === "*",
  );
  expect(star?.consumers?.map((found) => found.path)).toEqual(["src/through.ts"]);
  expect(contract("format")?.consumers).toEqual([
    { path: "src/far.ts", changed: false, side: "head", lines: lines(1) },
    { path: "src/twice.ts", changed: false, side: "head", lines: [...lines(1), ...lines(2)] },
    { path: "src/adapted.ts", changed: true, side: "head", lines: lines(3) },
    { path: "src/dropped.ts", changed: true, side: "base", lines: lines(1) },
    { path: "src/narrowed.ts", changed: true, side: "base", lines: lines(1) },
    { path: "src/trimmed.ts", changed: true, side: "base", lines: lines(1) },
  ]);
  expect(contract("gone")?.consumers).toEqual([
    { path: "src/stale.ts", changed: false, side: "head", lines: lines(1) },
    { path: "src/switched.ts", changed: true, side: "head", lines: lines(1) },
  ]);
  const moneyConsumers = file("src/money.ts")?.consumers.map((consumer) => consumer.path);
  expect(moneyConsumers).toContain("src/new-consumer.ts");
  expect(moneyConsumers).not.toContain("src/old-consumer.ts");
  expect(file("look.css")?.consumers[0]?.lines).toEqual(lines(1));
  const cssContract = model.contracts.find((found) => found.kind === "css-class");
  expect(cssContract).toBeDefined();
  expect(cssContract).not.toHaveProperty("consumers");
  expect(file("look.css")?.consumers.map((consumer) => consumer.path)).toEqual(["page.html"]);
  expect(file("src/money.ts")?.consumers.map((consumer) => consumer.path)).toContain(
    "src/unrelated.ts",
  );
  expect(model.neighbours.find((found) => found.path === "src/far.ts")?.offMap).toBe(true);
  expect(model.neighbours.find((found) => found.path === "src/index.ts")?.offMap).toBeUndefined();
  // The links of files that are only there for a consumer list are kept too.
  expect(model.graph.head).toContainEqual({ from: "src/far.ts", to: "src/index.ts" });
});

test("an unchanged default import of a CommonJS file is found in the head", async () => {
  const commonjs = buildFixtureRepository([
    {
      files: {
        "lib.js": "exports.a = 1;\nexports.b = 2;\n",
        "app.ts": 'import lib from "./lib";\n',
      },
    },
    { branch: "feature", files: { "lib.js": "const b = 2;\n" } },
  ]);
  const model = await modelOf(commonjs, "master..feature");
  const removed = model.contracts.find((found) => found.name === "a");
  expect(removed?.consumers).toEqual([
    { path: "app.ts", changed: false, side: "head", lines: lines(1) },
  ]);
});

test("a consumer's side and lines follow what the head still takes", async () => {
  const statements = buildFixtureRepository([
    {
      files: {
        "gone.ts": "export const gone = 1;\n",
        "x.ts": "export const a = 1;\n",
        "other.ts": "export const a = 2;\n",
        "types.ts": "export type T = 1;\n",
        "money.ts": "export const format = (a: number) => a;\n",
        "index.ts": 'export type * from "./types";\nexport * from "./money";\n',
        "far.ts": 'import { format } from "./index";\n',
        "moved.ts": 'import { a } from "./x";\n',
        "whole.ts": 'import { gone } from "./gone";\n',
        "passed.ts": 'import { gone } from "./gone";\n',
        "kept.ts": 'import { gone } from "./gone";\n',
        "renamed.ts": 'import { gone } from "./gone";\n',
        "bare.ts": 'import { gone } from "./gone";\n',
        "quoted.ts": "const q = () => 1;\nexport { q as 'a-b' };\n",
        "quotes.ts": 'export * from "./quoted";\n',
        "asked.ts": 'import { "a-b" as q } from "./quotes";\n',
        "order.ts": 'import { format } from "./index";\nimport "./money";\n',
        "spread.js": 'const { a } = require(\n  "./x",\n);\n',
      },
    },
    {
      branch: "feature",
      files: {
        "gone.ts": null,
        "x.ts": "export const b = 1;\n",
        "money.ts": "export const format = (a: string) => a;\n",
        "moved.ts": 'import { a } from "./other";\n',
        "whole.ts": 'import * as gone from "./gone";\n',
        "passed.ts": 'export { gone } from "./gone";\n',
        "renamed.ts": 'import { other } from "./gone";\n',
        "bare.ts": 'import "./gone";\n',
        "quoted.ts": "const q = (n: number) => n;\nexport { q as 'a-b' };\n",
      },
    },
  ]);
  const model = await modelOf(statements, "master..feature");
  const of = (name: string) =>
    model.contracts.find((found) => found.name === name)?.consumers ?? [];

  expect(sides(of("a"))).toEqual({ "spread.js": "head", "moved.ts": "base" });
  expect(of("a")[0]?.lines).toEqual([{ startLine: 1, endLine: 3 }]);
  expect(sides(of("gone"))).toEqual({
    "kept.ts": "head",
    "passed.ts": "head",
    "whole.ts": "head",
    "renamed.ts": "base",
    "bare.ts": "base",
  });
  const gone = model.files.find((found) => found.path === "gone.ts")?.consumers ?? [];
  // The file is still imported, whatever name is asked of it.
  expect(sides(gone)["renamed.ts"]).toBe("head");
  expect(sides(gone)["bare.ts"]).toBe("head");
  expect(of("format").map((found) => found.path)).toEqual(["far.ts", "order.ts"]);
  const money = model.files.find((found) => found.path === "money.ts")?.consumers ?? [];
  expect(
    money.find((found) => found.path === "order.ts")?.lines.map((line) => line.startLine),
  ).toEqual([1, 2]);
  const quoted = model.contracts.find((found) => found.path === "quoted.ts");
  expect(quoted?.consumers?.map((found) => found.path)).toEqual(["asked.ts"]);
});
