import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, firefox } from "@playwright/test";
import { buildViewer } from "../../scripts/prepare-viewer.ts";
import { type CommandRunner, runCommand } from "../../src/core/git/command-runner.ts";
import { embeddedModel, runCliWith } from "../cli/run-cli.ts";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";

export type ReviewFixture = { path: string; base: string; head: string; fingerprint: string };
export type Manifest = Record<
  | "pr"
  | "range"
  | "local"
  | "rich"
  | "bodyOnly"
  | "map"
  | "stylesheets"
  | "entities"
  | "large"
  | "diff"
  | "views"
  | "described"
  | "folding"
  | "consumers",
  ReviewFixture
>;

const pullRequestTitle = "Move cart pricing to currency-aware API";

const description = `# Why

Carts need a **currency**. <!-- a secret note -->

- [x] done
- <script>alert(1)</script>

![a diagram](https://example.invalid/diagram.png)

<div>
<!-- a hidden opening

and its hidden end -->
</div>

A footnote[^1].

[^1]: The note.

[docs](https://example.invalid/docs) [relative](docs/x.md) [evil](javascript:alert(1))

${"More detail.\n\n".repeat(20)}The last line.`;

function fakeGh(base: string, head: string, body = ""): CommandRunner {
  return async (request) => {
    if (request.command !== "gh") return runCommand(request);
    const pullRequest = {
      number: 42,
      title: pullRequestTitle,
      body,
      url: "https://github.com/acme/shop/pull/42",
      state: "OPEN",
      baseRefName: "master",
      headRefName: "feature",
      baseRefOid: base,
      headRefOid: head,
      mergeCommit: null,
    };
    return { exitCode: 0, stdout: Buffer.from(JSON.stringify(pullRequest)), stderr: "" };
  };
}

// The viewer is built first, so no test meets a stale bundle; the reviews come from the CLI.
export default async function setup() {
  for (const browser of [chromium, firefox]) {
    if (!existsSync(browser.executablePath())) {
      throw new Error("Playwright's browsers aren't installed. Run pnpm test:setup.");
    }
  }
  await buildViewer();
  const output = mkdtempSync(join(tmpdir(), "hawat-viewer-"));
  const repository = buildFixtureRepository([
    { files: { "src/cart/pricing.ts": "export const price = (n: number) => n;\n" } },
    {
      branch: "feature",
      files: {
        "src/cart/pricing.ts": "export const price = (n: number, currency: string) => n;\n",
        "src/cart/cart.tsx": "export const Cart = () => null;\n",
      },
    },
  ]);
  git(repository, "remote", "add", "origin", "https://github.com/acme/shop.git");
  const base = git(repository, "rev-parse", "master").trim();
  const head = git(repository, "rev-parse", "feature").trim();

  const keep = async (name: keyof Manifest, directory: string, ...args: string[]) => {
    const gh = { pr: fakeGh(base, head), described: fakeGh(base, head, description) };
    const runner = name === "pr" || name === "described" ? gh[name] : runCommand;
    const { exitCode, output: written, error } = await runCliWith(runner, directory, ...args);
    if (exitCode !== 0) throw new Error(`hawat ${args.join(" ")} failed: ${error}`);
    const source = written.trimEnd();
    const model = embeddedModel(source);
    const path = join(output, `${name}.html`);
    copyFileSync(source, path);
    return {
      path,
      base: model.target.base.sha,
      head: "sha" in model.target.head ? model.target.head.sha : "",
      fingerprint: model.fingerprint,
    };
  };

  const manifest: Manifest = {
    pr: await keep("pr", repository, "42"),
    described: await keep("described", repository, "42"),
    range: await keep("range", repository, "master..feature"),
    local: await keep("local", localRepository()),
    rich: await keep("rich", richRepository(), "master..feature"),
    bodyOnly: await keep("bodyOnly", bodyOnlyRepository(), "master..feature"),
    map: await keep("map", mapRepository(), "master..feature"),
    stylesheets: await keep("stylesheets", stylesheetsRepository(), "master..feature"),
    entities: await keep("entities", entitiesRepository(), "master..feature"),
    large: await keep("large", largeRepository(), "master..feature"),
    diff: await keep("diff", diffRepository(), "master..feature"),
    views: await keep("views", viewsRepository(), "master..feature"),
    folding: await keep("folding", foldingRepository(), "master..feature"),
    consumers: await keep("consumers", consumersRepository(), "master..feature"),
  };
  writeFileSync(join(output, "manifest.json"), JSON.stringify(manifest));
  process.env["HAWAT_VIEWER_REVIEWS"] = output;

  return () => {
    removeTemporaryDirectories();
    rmSync(output, { recursive: true, force: true });
  };
}

function localRepository() {
  const directory = buildFixtureRepository([
    { files: { "src/cart/pricing.ts": "export const price = (n: number) => n;\n" } },
  ]);
  writeFileSync(
    join(directory, "src/cart/pricing.ts"),
    "export const price = (n: number) => n * 2;\n",
  );
  return directory;
}

const lines = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${prefix}${index}\n`).join("");

// One change of every kind the lists show: breaking and added contracts, a lockfile, a binary
// file, a syntax error, a removed and a new file.
function richRepository() {
  return buildFixtureRepository([
    {
      files: {
        "src/cart/pricing.ts":
          "export function formatPrice(n: number): string {\n  return String(n);\n}\n",
        "src/cart/CartRow.tsx":
          "export function CartRow({ id }: { id: string }) {\n  return <li>{id}</li>;\n}\n",
        "src/legacy.ts": "export const legacy = 1;\n",
        "pnpm-lock.yaml": lines("base-", 40),
        "logo.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2]),
        "src/broken.ts": "export const ok = 1;\n",
      },
    },
    {
      branch: "feature",
      files: {
        "src/cart/pricing.ts":
          "export function formatCurrency(n: number, currency: string): string {\n  return currency + n;\n}\n",
        "src/cart/CartRow.tsx":
          "export function CartRow({ id, currency }: { id: string; currency: string }) {\n  return <li>{id}{currency}</li>;\n}\n",
        "src/legacy.ts": null,
        "pnpm-lock.yaml": lines("head-", 812),
        "logo.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 9, 9, 9]),
        "src/broken.ts": "export const ok = ;\n",
        "src/new/added.ts": "export const added = 1;\n",
      },
    },
  ]);
}

function bodyOnlyRepository() {
  return buildFixtureRepository([
    { files: { "src/a.ts": "export function a(): number {\n  return 1;\n}\n" } },
    { branch: "feature", files: { "src/a.ts": "export function a(): number {\n  return 2;\n}\n" } },
  ]);
}

// A changed file with an unchanged importer, an import moved from a removed file to a new one,
// a rename, and files without inner structure.
function mapRepository() {
  const renamed = "export const renamed = 'a long enough body so the move is a rename';\n";
  return buildFixtureRepository([
    {
      files: {
        "src/cart.ts": "export const cart = 1;\n",
        "src/checkout.ts": 'import { cart } from "./cart.ts";\nexport const total = cart;\n',
        "src/app.ts": 'import { legacy } from "./legacy.ts";\nexport const app = legacy;\n',
        "src/legacy.ts": "export const legacy = 1;\n",
        "src/a.ts": renamed,
        "README.md": "# one\n",
        "config.yaml": "a: 1\n",
      },
    },
    {
      branch: "feature",
      files: {
        "src/cart.ts": "export const cart = 2;\n",
        "src/app.ts": 'import { modern } from "./modern.ts";\nexport const app = modern;\n',
        "src/legacy.ts": null,
        "src/modern.ts": "export const modern = 1;\n",
        "src/a.ts": null,
        "src/b.ts": renamed,
        "README.md": "# two\n",
        "config.yaml": "a: 2\n",
      },
    },
  ]);
}

// A page links a stylesheet, which imports a second one; only the first stylesheet changes, so
// the page and the second stylesheet are its neighbours.
function stylesheetsRepository() {
  return buildFixtureRepository([
    {
      files: {
        "index.html": '<link rel="stylesheet" href="styles/main.css">\n<h1>Shop</h1>\n',
        "styles/main.css": '@import "tokens.css";\n.shop { color: var(--ink); }\n',
        "styles/tokens.css": ":root { --ink: #111; }\n",
      },
    },
    {
      branch: "feature",
      files: {
        "styles/main.css": '@import "tokens.css";\n.shop { color: var(--ink); margin: 0; }\n',
      },
    },
  ]);
}

function entitiesRepository() {
  return buildFixtureRepository([
    {
      files: {
        "src/cart.tsx":
          "export function CartRow({ id }: { id: string }) {\n  return <li>{id}</li>;\n}\nexport const keep = 1;\n",
      },
    },
    {
      branch: "feature",
      files: {
        "src/cart.tsx":
          "export function CartRow({ id }: { id: string }) {\n  return <li>row {id}</li>;\n}\nexport const keep = 1;\nexport function applyDiscount(total: number) {\n  return total;\n}\n",
      },
    },
  ]);
}

const manyFiles = (value: number) =>
  Object.fromEntries(
    Array.from({ length: 160 }, (_, index) => [
      `pkg${index % 4}/file${index}.ts`,
      index === 0
        ? `import { value as other } from "../pkg1/file1.ts";\nexport const value = ${value} + other;\n`
        : `export const value = ${value};\n`,
    ]),
  );

// 160 changed files in four folders: more than the map draws expanded.
function largeRepository() {
  return buildFixtureRepository([
    { files: manyFiles(0) },
    { branch: "feature", files: manyFiles(1) },
  ]);
}

const settings = (value: number) =>
  Object.fromEntries(
    Array.from({ length: 25 }, (_, index) => [
      `config/setting${index}.ts`,
      // The changed side exports one more thing: a contract that breaks nothing.
      `export const setting${index} = ${value};\n${value === 0 ? "" : `export const added${index} = 1;\n`}`,
    ]),
  );

// One breaking change with a consumer left behind, among 25 changed files that break nothing.
function foldingRepository() {
  const uses = 'import { price } from "./price.ts";\nexport const total = price(1);\n';
  return buildFixtureRepository([
    {
      files: {
        ...settings(0),
        "src/price.ts": "export function price(n: number) {\n  return n;\n}\n",
        "src/cart.ts": uses,
      },
    },
    {
      branch: "feature",
      files: {
        ...settings(1),
        "src/price.ts": "export function price(n: number, currency: string) {\n  return n;\n}\n",
      },
    },
  ]);
}

const api = (signature: string) =>
  `import { start } from "./start.ts";\nexport function read(${signature}) {\n  return start;\n}\nexport const write = 1;\n`;
const uses = (from: string, argument: string) =>
  `import { read } from "${from}";\n\nexport const value = read(${argument});\n`;
const lonely = (type: string) => `export function alone(n: ${type}) {\n  return n;\n}\n`;

// A changed function with 22 consumers, one of them changed with it, reached partly through an
// index file; a function nothing imports; a removed CSS class; a stylesheet a page links.
function consumersRepository() {
  const users = Object.fromEntries(
    Array.from({ length: 20 }, (_, index) => [
      `src/users/user${String(index).padStart(2, "0")}.ts`,
      uses("../api.ts", "1"),
    ]),
  );
  return buildFixtureRepository([
    {
      files: {
        ...users,
        "src/api.ts": api("n: number"),
        "src/start.ts": "export const start = 1;\n",
        "src/index.ts": 'export * from "./api.ts";\n',
        "src/far.ts": uses("./index.ts", "1"),
        "src/updated.ts": uses("./api.ts", "1"),
        "src/whole.ts": 'import * as api from "./api.ts";\nexport const all = api;\n',
        "src/writer.ts": 'import { write } from "./api.ts";\nexport const copy = write;\n',
        "src/lonely.ts": lonely("number"),
        "styles/main.css": ".old { color: red; }\n.kept { color: blue; }\n",
        "index.html": '<link rel="stylesheet" href="styles/main.css">\n',
      },
    },
    {
      branch: "feature",
      files: {
        "src/api.ts": api("n: number, strict: boolean"),
        "src/updated.ts": uses("./api.ts", "1, true"),
        "src/lonely.ts": lonely("string"),
        "styles/main.css": ".kept { color: blue; }\n",
      },
    },
  ]);
}

const filler = Array.from(
  { length: 12 },
  (_, index) => `export const filler${index} = ${index};\n`,
).join("");

const cartFile = (props: string, total: number) =>
  `// Cart rows\nexport function CartRow({ id${props} }: { id: string${props.replace(",", ";")} }) {\n  return <li>{id}</li>;\n}\n${filler}export const total = ${total};\n`;

// One component whose props change and a line far below it, so the file diff has two hunks with
// unchanged lines between them and the component's own diff folds the second hunk away.
function diffRepository() {
  return buildFixtureRepository([
    { files: { "src/cart.tsx": cartFile("", 0) } },
    { branch: "feature", files: { "src/cart.tsx": cartFile(", currency", 1) } },
  ]);
}

const constants = (name: string, count: number) =>
  Array.from({ length: count }, (_, index) => `export const ${name}${index} = ${index};\n`).join(
    "",
  );

// The function sits on different lines at base and at head (30 lines are added above it).
const longFile = (version: 1 | 2) =>
  `${constants("filler", 139)}${version === 2 ? constants("added", 30) : ""}export function target(value: number) {\n  return value * ${version};\n}\n${constants("after", 200)}`;

// A long file whose changed function is far below the first screen, to see that the Base and Head
// views bring it into view.
function viewsRepository() {
  return buildFixtureRepository([
    { files: { "src/long.ts": longFile(1) } },
    { branch: "feature", files: { "src/long.ts": longFile(2) } },
  ]);
}
