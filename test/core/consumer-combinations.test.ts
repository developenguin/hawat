import { afterAll, expect, test } from "vitest";
import {
  buildFixtureRepository,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { modelOf } from "../fixtures/model-helper.ts";

afterAll(removeTemporaryDirectories);

// Every way of exporting something, crossed with every way of handing it on and taking it. The
// final importer must be listed for the changed file, whatever the combination.

// The changed file, and the name a consumer asks it for.
const sources = {
  named: { file: "x.ts", name: "a", text: (v: number) => `export const a = ${v};\n` },
  defaultExport: { file: "x.ts", name: "default", text: (v: number) => `export default ${v};\n` },
  commonjs: { file: "x.js", name: "a", text: (v: number) => `exports.a = ${v};\n` },
  asset: { file: "x.svg", name: "default", text: (v: number) => `<svg id="${v}"/>\n` },
  unparsed: {
    file: "x.ts",
    name: "a",
    text: (v: number) => `export type * from "./types";\nexport const a = ${v};\n`,
  },
};

// The files between the changed file and the consumer, and what the consumer asks the last for.
type HandOn = (from: string, name: string) => { files: string[]; name: string | undefined };

const reExport = (from: string, name: string) => `export { ${name} as b } from "${from}";\n`;
const handOns: Record<string, HandOn> = {
  directly: (from, name) => ({ files: [], name }),
  exportFrom: (from, name) => ({ files: [reExport(from, name)], name: "b" }),
  star: (from, name) => ({ files: [`export * from "${from}";\n`], name }),
  twoStars: (from, name) => ({
    files: [`export * from "${from}";\n`, `export * from "./hand1";\n`],
    name,
  }),
  starThenExportFrom: (from, name) => ({
    files: [`export * from "${from}";\n`, reExport("./hand1", name)],
    name: "b",
  }),
  importThenExport: (from, name) => ({
    files: [`import { ${name} as c } from "${from}";\nexport { c as b };\n`],
    name: "b",
  }),
  namespaceFrom: (from) => ({ files: [`export * as b from "${from}";\n`], name: "b" }),
  importNamespace: (from) => ({
    files: [`import * as b from "${from}";\nexport { b };\n`],
    name: "b",
  }),
  moduleExports: (from) => ({ files: [`module.exports = require("${from}");\n`], name: undefined }),
  importRequire: (from) => ({
    files: [`import b = require("${from}");\nexport { b };\n`],
    name: "b",
  }),
  moduleExportsProperty: (from) => ({
    files: [`exports.b = require("${from}");\n`],
    name: "b",
  }),
  moduleExportsSpread: (from) => ({
    files: [`module.exports = { ...require("${from}") };\n`],
    name: undefined,
  }),
  unknownStar: (from, name) => ({
    files: [`export * from "lib";\nexport const own = 1;\nexport * from "${from}";\n`],
    name,
  }),
  exportEquals: (from) => ({
    files: [`import b = require("${from}");\nexport = b;\n`],
    name: undefined,
  }),
};

// A modern hand-on, then an old-style one on top of it.
for (const modern of [
  "exportFrom",
  "star",
  "importThenExport",
  "namespaceFrom",
  "importNamespace",
]) {
  for (const old of ["moduleExports", "moduleExportsProperty", "moduleExportsSpread"]) {
    handOns[`${modern}-${old}`] = (from, name) => {
      const first = handOns[modern]!(from, name);
      const second = handOns[old]!("./hand1", first.name ?? name);
      return { files: [...first.files, ...second.files], name: second.name };
    };
  }
}

// `export *` never passes on a default, and passes nothing on from a file without exports.
const impossible = (source: string, name: string, handOn: string) =>
  ["star", "twoStars", "starThenExportFrom", "unknownStar"].includes(handOn.split("-")[0]!) &&
  (name === "default" || source === "asset");

const takes = {
  named: (from: string, name: string) => `import { ${name} as taken } from "${from}";\n`,
  namespace: (from: string) => `import * as taken from "${from}";\n`,
  defaulted: (from: string) => `import taken from "${from}";\n`,
  required: (from: string) => `const taken = require("${from}");\n`,
  dynamic: (from: string) => `const taken = () => import("${from}");\n`,
};

const cases = Object.entries(sources).flatMap(([label, source]) =>
  Object.entries(handOns)
    .filter(([handOn]) => !impossible(label, source.name, handOn))
    .flatMap(([handOn, via]) =>
      Object.entries(takes)
        // A default import takes something only where there is a default to take.
        .filter(
          ([take]) =>
            take !== "defaulted" ||
            (handOn === "directly" && source.name === "default") ||
            ["moduleExports", "moduleExportsSpread", "exportEquals"].includes(
              handOn.split("-").at(-1)!,
            ),
        )
        .map(([take, statement]) => ({
          folder: `${label}-${handOn}-${take}`,
          source,
          via,
          statement,
        })),
    ),
);

const base: Record<string, string> = {};
const head: Record<string, string> = {};
for (const { folder, source, via, statement } of cases) {
  const { file, name, text } = source;
  const specifier = `./${file.replace(/\.(?:ts|js)$/, "")}`;
  const { files, name: asked } = via(specifier, name);
  base[`${folder}/${file}`] = text(1);
  head[`${folder}/${file}`] = text(2);
  for (const [index, content] of files.entries()) base[`${folder}/hand${index + 1}.ts`] = content;
  const last = files.length === 0 ? specifier : `./hand${files.length}`;
  base[`${folder}/app.ts`] =
    asked !== undefined
      ? statement(last, asked)
      : (statement === takes.named ? takes.namespace : statement)(last, "");
}

const repository = buildFixtureRepository([{ files: base }, { branch: "feature", files: head }]);

test(`the final importer is listed in all ${cases.length} combinations`, async () => {
  const model = await modelOf(repository, "master..feature");
  const missed = model.files
    .filter((file) => {
      const app = `${file.path.split("/")[0]}/app.ts`;
      return !file.consumers.some((consumer) => consumer.path === app);
    })
    .map((file) => file.path.split("/")[0]);
  expect(model.files).toHaveLength(cases.length);
  expect(missed).toEqual([]);
});
