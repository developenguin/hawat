import { afterAll, describe, expect, test } from "vitest";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { goldenFor, modelOf } from "../fixtures/model-helper.ts";

afterAll(removeTemporaryDirectories);

const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]);
const newPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x02]);

const repository = buildFixtureRepository([
  {
    files: {
      "src/app.ts": "export const a = 1;\n",
      "src/old-name.ts": "export const x = 1;\n",
      "src/removed.css": ".a {}\n",
      "pnpm-lock.yaml": "lockfileVersion: 9\npackages: 1\n",
      "assets/logo.png": png,
      "run.sh": "echo hi\n",
      "crlf.ts": "a\nb\n",
      "docs/readme.md": "# Title\n",
    },
  },
  {
    branch: "feature",
    files: {
      "src/app.ts": "export const a = 2;\nexport const b = 3;\n",
      "src/old-name.ts": null,
      "src/new-name.ts": "export const x = 1;\n",
      "src/removed.css": null,
      "pnpm-lock.yaml": "lockfileVersion: 9\npackages: 2\nextra: true\n",
      "assets/logo.png": newPng,
      "crlf.ts": "a\r\nb\r\n",
      "src/new.tsx": "export const View = () => <div />;\n",
    },
    executable: ["run.sh"],
    symlinks: { "src/link.ts": "new.tsx" },
  },
]);
git(repository, "update-index", "--add", "--cacheinfo", `160000,${"a".repeat(40)},vendor/lib`);
git(repository, "commit", "--quiet", "--amend", "--no-edit");

const edges = (model: Awaited<ReturnType<typeof modelOf>>) => ({
  base: model.graph.base.map(({ from, to }) => `${from} > ${to}`),
  head: model.graph.head.map(({ from, to }) => `${from} > ${to}`),
  neighbours: model.neighbours.map((neighbour) => neighbour.path),
});

describe("change model", () => {
  test("lists every kind of change, matching the golden model", async () => {
    const model = await modelOf(repository, "master..feature");
    expect(model).toEqual(goldenFor("every-kind-of-change", model));
  });

  test("Binary file", async () => {
    const model = await modelOf(repository, "master..feature");
    const logo = model.files.find((file) => file.path === "assets/logo.png");
    expect(logo).toMatchObject({ status: "changed", kind: "binary", hunks: [] });
    expect(logo?.base).toBeUndefined();
    expect(logo?.head).toBeUndefined();
  });

  test("a submodule is an other file whose text names its commit", async () => {
    const model = await modelOf(repository, "master..feature");
    expect(model.files.find((file) => file.path === "vendor/lib")).toMatchObject({
      status: "new",
      kind: "other",
      head: { text: `Subproject commit ${"a".repeat(40)}` },
    });
  });

  test("Different change, different fingerprint", async () => {
    const other = buildFixtureRepository([
      { files: { "a.ts": "a\n" } },
      { branch: "b", files: { "a.ts": "b\n" } },
      { branch: "c", from: "master", files: { "a.ts": "c\n" } },
    ]);
    const first = await modelOf(other, "master..b");
    const second = await modelOf(other, "master..c");
    expect(first.fingerprint).toMatch(/^[0-9a-f]{12}$/);
    expect(first.fingerprint).not.toBe(second.fingerprint);
    expect((await modelOf(other, "master..b")).fingerprint).toBe(first.fingerprint);
  });

  test("Unparseable file", async () => {
    const directory = buildFixtureRepository([
      { files: { "src/broken.ts": "export const a = 1;\n", "src/ok.ts": "export const b = 1;\n" } },
      {
        branch: "feature",
        files: { "src/broken.ts": "export const a = ;\n", "src/ok.ts": "export const b = 2;\n" },
      },
    ]);
    const { files } = await modelOf(directory, "master..feature");
    expect(files.map((file) => [file.path, file.kind, file.parseError ?? false])).toEqual([
      ["src/broken.ts", "other", true],
      ["src/ok.ts", "supported", false],
    ]);
    expect(files[0]?.hunks).toHaveLength(1);
    expect(files[0]?.head?.highlights).toEqual([]);
    expect(files[1]?.head?.highlights.length).toBeGreaterThan(0);
  });

  test("Entities inside a file", async () => {
    const directory = buildFixtureRepository([
      {
        files: {
          "src/cart.tsx":
            "export function CartRow() {\n  return <li>row</li>;\n}\nexport const total = 1;\n",
        },
      },
      {
        branch: "feature",
        files: {
          "src/cart.tsx":
            "export function applyDiscount(a: number) {\n  return a;\n}\nexport function CartRow() {\n  return <li>discounted row</li>;\n}\nexport const total = 1;\n",
        },
      },
    ]);
    const { files } = await modelOf(directory, "master..feature");
    expect(
      files[0]?.entities.map((entity) => [entity.kind, entity.name, entity.status, entity.head]),
    ).toEqual([
      ["component", "CartRow", "changed", { startLine: 4, endLine: 6 }],
      ["function", "applyDiscount", "new", { startLine: 1, endLine: 3 }],
    ]);
  });

  describe("import graph", () => {
    test("a graph with several edges, matching the golden model", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "src/a.ts": "export const a = 1;\n",
            "src/b.ts": 'import { a } from "./a";\nexport const b = a;\n',
            "src/c.tsx":
              'import { a } from "./a";\nimport { b } from "./b";\nexport const C = () => <i>{a + b}</i>;\n',
            "src/zeta.ts": 'import { a } from "./a.js";\nexport const z = a;\n',
            "src/user.ts": 'import { g } from "./gone";\nexport const u = g;\n',
            "src/gone.ts": "export const g = 1;\n",
          },
        },
        { branch: "feature", files: { "src/a.ts": "export const a = 2;\n", "src/gone.ts": null } },
      ]);
      const model = await modelOf(directory, "master..feature");
      expect(edges(model)).toEqual({
        base: [
          "src/b.ts > src/a.ts",
          "src/c.tsx > src/a.ts",
          "src/c.tsx > src/b.ts",
          "src/user.ts > src/gone.ts",
          "src/zeta.ts > src/a.ts",
        ],
        head: [
          "src/b.ts > src/a.ts",
          "src/c.tsx > src/a.ts",
          "src/c.tsx > src/b.ts",
          "src/zeta.ts > src/a.ts",
        ],
        neighbours: ["src/b.ts", "src/c.tsx", "src/user.ts", "src/zeta.ts"],
      });
      expect(goldenFor("import-graph", model)).toEqual(model);
    });

    test("Changed files and neighbours", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "src/cart.ts": "export const a = 1;\n",
            "src/checkout.ts": 'import { a } from "./cart";\nexport const b = a;\n',
            "src/other.ts": "export const c = 1;\n",
            "src/far.ts": 'import { b } from "./checkout";\nexport const d = b;\n',
          },
        },
        { branch: "feature", files: { "src/cart.ts": "export const a = 2;\n" } },
      ]);
      const model = await modelOf(directory, "master..feature");
      expect(edges(model)).toEqual({
        base: ["src/checkout.ts > src/cart.ts"],
        head: ["src/checkout.ts > src/cart.ts"],
        neighbours: ["src/checkout.ts"],
      });
      expect(model.neighbours[0]).toMatchObject({ kind: "supported", language: "typescript" });
      expect(model.neighbours[0]?.head?.text).toContain("import { a }");
    });

    test("Before and after: a renamed file keeps its edges under each snapshot's own path", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "src/legacy.ts": "export const a = 1;\n",
            "src/use.ts": 'import { a } from "./legacy";\n',
          },
        },
        {
          branch: "feature",
          files: {
            "src/legacy.ts": null,
            "src/modern.ts": "export const a = 1;\n",
            "src/use.ts": 'import { a } from "./modern";\n',
          },
        },
      ]);
      const model = await modelOf(directory, "master..feature");
      expect(edges(model)).toEqual({
        base: ["src/use.ts > src/legacy.ts"],
        head: ["src/use.ts > src/modern.ts"],
        neighbours: [],
      });
    });

    test("Alias imports connect files", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "tsconfig.json":
              '{ // comment\n "compilerOptions": { "paths": { "@/*": ["src/*"], }, }, }',
            "src/app.tsx":
              'import { cart } from "@/cart";\nexport const App = () => <i>{cart}</i>;\n',
            "src/cart.ts": "export const cart = 1;\n",
          },
        },
        { branch: "feature", files: { "src/cart.ts": "export const cart = 2;\n" } },
      ]);
      expect(edges(await modelOf(directory, "master..feature")).head).toEqual([
        "src/app.tsx > src/cart.ts",
      ]);
    });

    test("HTML and CSS files reference scripts, styles and imported styles", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "web/index.html":
              '<link href="app.css" rel="stylesheet"><script src="/main.ts"></script><script src="https://cdn.example/x.js"></script>\n',
            "web/app.css": '@import "base.css";\n.a { color: red }\n',
            "web/base.css": ".b { color: red }\n",
            "web/main.ts": "export const m = 1;\n",
          },
        },
        {
          branch: "feature",
          files: { "web/app.css": '@import "base.css";\n.a { color: blue }\n' },
        },
      ]);
      expect(edges(await modelOf(directory, "master..feature")).head).toEqual([
        "web/app.css > web/base.css",
        "web/index.html > web/app.css",
      ]);
    });

    test("an unparseable file has no outgoing edges but keeps incoming ones", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "src/broken.ts": 'import { a } from "./a";\nexport const b = ;\n',
            "src/a.ts": "export const a = 1;\n",
            "src/user.ts": 'import { b } from "./broken";\n',
          },
        },
        {
          branch: "feature",
          files: { "src/broken.ts": 'import { a } from "./a";\nexport const b = 2;\nconst = ;\n' },
        },
      ]);
      expect(edges(await modelOf(directory, "master..feature")).head).toEqual([
        "src/user.ts > src/broken.ts",
      ]);
    });

    test("neighbours of any kind carry the content they have", async () => {
      const directory = buildFixtureRepository([
        {
          files: {
            "src/main.ts":
              'import data from "./data.json";\nimport "./logo.png";\nexport { data };\n',
            "src/data.json": '{"a": 1}\n',
            "src/logo.png": Buffer.from([0x89, 0x50, 0x00, 0x01]),
          },
        },
        {
          branch: "feature",
          files: {
            "src/main.ts":
              'import data from "./data.json";\nimport "./logo.png";\nexport { data as d };\n',
          },
        },
      ]);
      const model = await modelOf(directory, "master..feature");
      expect(model.neighbours.map((n) => [n.path, n.kind, n.head?.text ?? null])).toEqual([
        ["src/data.json", "other", '{"a": 1}\n'],
        ["src/logo.png", "binary", null],
      ]);
    });
  });
});
