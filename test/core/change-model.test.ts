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
});
