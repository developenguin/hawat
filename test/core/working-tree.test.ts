import { chmodSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { localModelOf } from "../fixtures/model-helper.ts";
import { runCli } from "../cli/run-cli.ts";

afterAll(removeTemporaryDirectories);

const summary = (model: Awaited<ReturnType<typeof localModelOf>>) =>
  model.files.map((file) =>
    `${file.status} ${file.kind} ${file.path} ${file.notes.join(";")}`.trim(),
  );

function committedRepository() {
  return buildFixtureRepository([
    {
      files: {
        "kept.ts": "kept\n",
        "edited.ts": "one\n",
        "gone.ts": "gone\n",
        "tool.sh": "x\n",
        ".gitignore": "ignored.ts\n",
      },
    },
  ]);
}

function nestedRepository(directory: string, name: string) {
  const nested = join(directory, name);
  mkdirSync(nested);
  git(nested, "init", "--quiet");
  git(nested, "commit", "--quiet", "--allow-empty", "-m", "nested");
  return git(nested, "rev-parse", "HEAD").trim();
}

describe("working-tree snapshot", () => {
  test("covers edits, additions, removals, modes, symlinks and nested repositories", async () => {
    const directory = committedRepository();
    writeFileSync(join(directory, "edited.ts"), "two\n");
    writeFileSync(join(directory, "new.ts"), "new\n");
    writeFileSync(join(directory, "ignored.ts"), "ignored\n");
    mkdirSync(join(directory, ".hawat"));
    writeFileSync(join(directory, ".hawat", "review.html"), "x");
    rmSync(join(directory, "gone.ts"));
    chmodSync(join(directory, "tool.sh"), 0o755);
    symlinkSync("kept.ts", join(directory, "link.ts"));
    nestedRepository(directory, "untracked-repo");

    const model = await localModelOf(directory);

    expect(model.target).toMatchObject({
      kind: "local",
      local: true,
      head: { label: "working tree" },
    });
    expect(summary(model)).toEqual([
      "changed supported edited.ts",
      "removed supported gone.ts",
      "new other link.ts",
      "new supported new.ts",
      "changed other tool.sh mode 100644 → 100755",
      "new other untracked-repo",
    ]);
    expect(model.files.find((file) => file.path === "untracked-repo")?.head?.text).toBe(
      "Untracked nested repository",
    );
    expect(model.files.find((file) => file.path === "link.ts")?.head?.text).toBe("kept.ts");
  });

  test("reads a submodule's commit from the index", async () => {
    const directory = committedRepository();
    const commit = nestedRepository(directory, "sub");
    git(directory, "add", "sub");
    const model = await localModelOf(directory);
    expect(summary(model)).toEqual(["new other sub"]);
    expect(model.files[0]?.head?.text).toBe(`Subproject commit ${commit}`);
  });

  test("a file git's filters leave unchanged isn't a change", async () => {
    const directory = buildFixtureRepository([
      { files: { ".gitattributes": "* text eol=crlf\n", "a.ts": "a\n", "b.ts": "b\n" } },
    ]);
    writeFileSync(join(directory, "a.ts"), "a\r\n");
    writeFileSync(join(directory, "b.ts"), "changed\r\n");
    expect(summary(await localModelOf(directory))).toEqual(["changed supported b.ts"]);
  });

  test("without core.fileMode a tracked file keeps its index mode", async () => {
    const directory = committedRepository();
    git(directory, "config", "core.fileMode", "false");
    chmodSync(join(directory, "tool.sh"), 0o755);
    writeFileSync(join(directory, "edited.ts"), "two\n");
    expect(summary(await localModelOf(directory))).toEqual(["changed supported edited.ts"]);
  });

  test("Merge conflict stops the run", async () => {
    const directory = buildFixtureRepository([
      { files: { "a.ts": "base\n" } },
      { branch: "other", files: { "a.ts": "other\n" } },
      { branch: "master", files: { "a.ts": "master\n" } },
    ]);
    expect(() => git(directory, "merge", "--quiet", "other")).toThrow(
      /CONFLICT|exit code|Command failed/,
    );
    expect((await runCli(directory)).error).toBe(
      "Resolve the conflict in a.ts first, or review commits instead: hawat <base>..<head>\n",
    );
  });

  test.skipIf(process.getuid?.() === 0)("File can't be read", async () => {
    const directory = committedRepository();
    writeFileSync(join(directory, "secret.ts"), "secret\n");
    chmodSync(join(directory, "secret.ts"), 0o000);
    expect((await runCli(directory)).error).toBe(
      "Can't read secret.ts. Check its permissions and try again.\n",
    );
  });

  test("Nothing to review", async () => {
    const result = await runCli(committedRepository());
    expect(result.exitCode).toBe(1);
    expect(result.error).toMatch(
      /^Reading 5 files at \w{7} and 5 files in the working tree …\nComparing 0 changed files …\nThere are no changes to review between HEAD and working tree\.\n$/,
    );
  });

  test("equal git ids with different bytes keep their own content", async () => {
    const directory = buildFixtureRepository([{ files: { "a.ts": "x\r\n" } }]);
    writeFileSync(join(directory, ".gitattributes"), "* text\n");
    writeFileSync(join(directory, "c.ts"), "x\n");
    const model = await localModelOf(directory);
    expect(model.files.find((file) => file.path === "a.ts")?.notes).toEqual([]);
    expect(model.files.find((file) => file.path === "c.ts")?.head?.text).toBe("x\n");
  });

  test("a skip-worktree file missing on disk stays as the index has it", async () => {
    const directory = committedRepository();
    git(directory, "update-index", "--skip-worktree", "kept.ts");
    rmSync(join(directory, "kept.ts"));
    writeFileSync(join(directory, "edited.ts"), "two\n");
    expect(summary(await localModelOf(directory))).toEqual(["changed supported edited.ts"]);
  });

  test("an untracked nested repository named like a source file is an other file", async () => {
    const directory = committedRepository();
    nestedRepository(directory, "tool.ts");
    expect(summary(await localModelOf(directory))).toEqual(["new other tool.ts"]);
  });

  test("uncommitted work gets a graph and neighbours", async () => {
    const directory = buildFixtureRepository([
      {
        files: {
          "src/cart.ts": "export const a = 1;\n",
          "src/checkout.ts": 'import { a } from "./cart";\nexport const b = a;\n',
        },
      },
    ]);
    writeFileSync(join(directory, "src/cart.ts"), "export const a = 2;\n");
    writeFileSync(
      join(directory, "src/new.ts"),
      'import { a } from "./cart";\nexport const n = a;\n',
    );
    const model = await localModelOf(directory);
    expect(model.graph.head.map(({ from, to }) => `${from} > ${to}`)).toEqual([
      "src/checkout.ts > src/cart.ts",
      "src/new.ts > src/cart.ts",
    ]);
    expect(model.neighbours.map((neighbour) => neighbour.path)).toEqual(["src/checkout.ts"]);
  });
});

// Windows refuses to create such files.
describe.skipIf(process.platform === "win32")("names git reads as more than a name", () => {
  test("a newline, a leading quote and a trailing carriage return keep their own content", async () => {
    const directory = committedRepository();
    writeFileSync(join(directory, "a.txt"), "plain\n");
    git(directory, "add", "a.txt");
    git(directory, "commit", "--quiet", "-m", "a");
    const names = ['"a.txt"', '"open', "back\\slash\nline", "end\r"];
    for (const name of names) writeFileSync(join(directory, name), `${JSON.stringify(name)}\n`);

    const model = await localModelOf(directory);

    expect(model.files.map((file) => [file.path, file.head?.text])).toEqual(
      names.toSorted().map((name) => [name, `${JSON.stringify(name)}\n`]),
    );
  });
});
