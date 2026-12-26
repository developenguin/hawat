import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { afterAll, describe, expect, test } from "vitest";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { goldenFor, localModelOf, modelOf } from "../fixtures/model-helper.ts";

afterAll(removeTemporaryDirectories);

const latin1 = (text: string) => Buffer.from(text, "latin1");
const on = (directory: string, name: string) =>
  Buffer.concat([Buffer.from(`${directory}/`), latin1(name)]);

type Model = Awaited<ReturnType<typeof localModelOf>>;
const summary = (model: Model) => model.files.map((file) => `${file.status} ${file.path}`);
const headEdges = (model: Model) => model.graph.head.map(({ from, to }) => `${from} > ${to}`);

// Puts files in the index by name bytes, so a range can be built where the disk refuses them.
function stage(directory: string, files: Record<string, string | null | { linkTo: string }>) {
  const records = Object.entries(files).map(([path, content]) => {
    if (content === null) return latin1(`0 ${"0".repeat(40)}\t${path}\0`);
    const isLink = typeof content === "object";
    const id = execFileSync("git", ["hash-object", "-w", "--stdin"], {
      cwd: directory,
      input: isLink ? latin1(content.linkTo) : content,
      encoding: "utf8",
    }).trim();
    return latin1(`${isLink ? "120000" : "100644"} ${id}\t${path}\0`);
  });
  execFileSync("git", ["update-index", "-z", "--index-info"], {
    cwd: directory,
    input: Buffer.concat(records),
  });
}

function rangeRepository() {
  const directory = buildFixtureRepository([{ files: { "app.ts": "export const a = 1;\n" } }]);
  stage(directory, {
    "edited-é.txt": "one\n",
    "gone-é.txt": "gone\n",
    "old-é.txt": "moved\n",
  });
  git(directory, "commit", "--quiet", "-m", "base");
  git(directory, "checkout", "--quiet", "-b", "feature");
  stage(directory, {
    "edited-é.txt": "two\n",
    "gone-é.txt": null,
    "old-é.txt": null,
    "renamed-é.txt": "moved\n",
    "new-é.txt": "new\n",
    "new-link": { linkTo: "new-é.txt" },
    "dossié/a.ts": 'import { b } from "./b.ts";\nexport const a = b;\n',
    "dossié/b.ts": "export const b = 1;\n",
  });
  git(directory, "commit", "--quiet", "-m", "head");
  return directory;
}

describe("unreadable names in a range", () => {
  test("Range includes the file", async () => {
    const model = await modelOf(rangeRepository(), "master..feature");
    expect(model).toEqual(goldenFor("unreadable-names", model));
    expect(summary(model)).toEqual([
      "new dossi\\xE9/a.ts",
      "new dossi\\xE9/b.ts",
      "changed edited-\\xE9.txt",
      "removed gone-\\xE9.txt",
      "new new-\\xE9.txt",
      "new new-link",
      "renamed renamed-\\xE9.txt",
    ]);
    expect(headEdges(model)).toEqual(["dossi\\xE9/a.ts > dossi\\xE9/b.ts"]);
    expect(model.files.find((file) => file.path === "new-link")?.head?.text).toBeUndefined();
  });
});

function committed(files: Record<string, string> = {}) {
  const directory = buildFixtureRepository([{ files: { "kept.ts": "kept\n" } }]);
  for (const [name, content] of Object.entries(files)) {
    const folder = name.slice(0, name.lastIndexOf("/") + 1);
    if (folder) mkdirSync(on(directory, folder), { recursive: true });
    writeFileSync(on(directory, name), content);
  }
  git(directory, "add", "--all");
  git(directory, "commit", "--quiet", "--allow-empty", "-m", "files");
  return directory;
}

// Other systems refuse to create such files.
describe.skipIf(process.platform !== "linux")("unreadable names in current work", () => {
  test("new, edited, deleted and renamed files are included", async () => {
    const directory = committed({ "edited-é": "one\n", "gone-é": "gone\n", "old-é": "moved\n" });
    writeFileSync(on(directory, "edited-é"), "two\n");
    rmSync(on(directory, "gone-é"));
    renameSync(on(directory, "old-é"), on(directory, "renamed-é"));
    writeFileSync(on(directory, "café.txt"), "new\n");

    const model = await localModelOf(directory);

    expect(summary(model)).toEqual([
      "new caf\\xE9.txt",
      "changed edited-\\xE9",
      "removed gone-\\xE9",
      "renamed renamed-\\xE9",
    ]);
    expect(model.files[0]?.head?.text).toBe("new\n");
    expect(model.files[1]?.base?.text).toBe("one\n");
    expect(model.files[1]?.head?.text).toBe("two\n");
  });

  test("Supported files in an unreadable folder have entities, contracts and connections", async () => {
    const directory = committed();
    mkdirSync(on(directory, "dossié"));
    writeFileSync(
      on(directory, "dossié/a.ts"),
      'import { b } from "./b.ts";\nexport const a = b;\n',
    );
    writeFileSync(on(directory, "dossié/b.ts"), "export const b = 1;\n");

    const model = await localModelOf(directory);

    expect(headEdges(model)).toEqual(["dossi\\xE9/a.ts > dossi\\xE9/b.ts"]);
    expect(model.files.map((file) => file.entities.map((entity) => entity.name))).toEqual([
      ["a"],
      ["b"],
    ]);
    expect(JSON.stringify(model.contracts)).toContain("dossi\\\\xE9/b.ts");
  });

  test("an unchanged link to such a file is not a change; a new one has no target", async () => {
    const directory = committed({ "é.txt": "x\n" });
    symlinkSync(latin1("é.txt"), `${directory}/kept-link`);
    git(directory, "add", "--all");
    git(directory, "commit", "--quiet", "-m", "link");
    symlinkSync(latin1("é.txt"), `${directory}/new-link`);

    const model = await localModelOf(directory);

    expect(summary(model)).toEqual(["new new-link"]);
    expect(model.files[0]?.head?.text).toBeUndefined();
  });

  test("Messages use the coded name", async () => {
    const directory = committed();
    writeFileSync(on(directory, "é.txt"), "x\n");
    chmodSync(on(directory, "é.txt"), 0);
    await expect(localModelOf(directory)).rejects.toThrow("\\xE9.txt");
  });

  test("Conflict message uses the coded name", async () => {
    const directory = committed({ "é.txt": "base\n" });
    git(directory, "checkout", "--quiet", "-b", "other");
    writeFileSync(on(directory, "é.txt"), "other\n");
    git(directory, "commit", "--quiet", "-am", "other");
    git(directory, "checkout", "--quiet", "master");
    writeFileSync(on(directory, "é.txt"), "mine\n");
    git(directory, "commit", "--quiet", "-am", "mine");
    expect(() => git(directory, "merge", "other")).toThrow("Command failed");
    await expect(localModelOf(directory)).rejects.toThrow("\\xE9.txt");
  });

  test("Coded and literal names stay apart; import text never matches a coded name", async () => {
    const directory = committed();
    writeFileSync(on(directory, "é.txt"), "x\n");
    writeFileSync(on(directory, "è.txt"), "x2\n");
    writeFileSync(`${directory}/\\xE9.txt`, "y\n");
    writeFileSync(on(directory, "café.ts"), "export const c = 1;\n");
    writeFileSync(`${directory}/main.ts`, "import './caf\\xE9.ts';\n");

    const model = await localModelOf(directory);

    expect(summary(model)).toEqual([
      "new \\\\xE9.txt",
      "new \\xE8.txt",
      "new \\xE9.txt",
      "new caf\\xE9.ts",
      "new main.ts",
    ]);
    expect(headEdges(model)).toEqual([]);
  });

  test("Neighbour with an unreadable name", async () => {
    const folder = committed({ "dossié/b.ts": "export const b = 1;\n" });
    writeFileSync(on(folder, "dossié/a.ts"), 'import "./b.ts";\n');

    const model = await localModelOf(folder);

    expect(model.neighbours.map((neighbour) => neighbour.path)).toEqual(["dossi\\xE9/b.ts"]);
  });
});
