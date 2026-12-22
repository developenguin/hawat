import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import type { Launch } from "../../src/store/launch.ts";
import {
  addBareOrigin,
  buildFixtureRepository,
  createTemporaryDirectory,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { embeddedModel, runCli, runCliWithOptions } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

const sha = (directory: string, revision: string) => git(directory, "rev-parse", revision).trim();
const reviewPath = (output: string) => output.trimEnd();

function threeCommits() {
  return buildFixtureRepository([
    { files: { "a.ts": "export const a = 1;\n" } },
    { branch: "feature", files: { "b.ts": "export const b = 1;\n" } },
    { files: { "c.ts": "export const c = 1;\n" } },
  ]);
}

// A repository whose default branch master left "feature" at its first commit, with origin/HEAD set.
function featureLeftMaster() {
  const directory = buildFixtureRepository([
    { files: { "a.ts": "export const a = 1;\n", ".gitignore": "ignored.ts\n" } },
    { branch: "feature", files: { "b.ts": "export const b = 1;\n" } },
    { files: { "c.ts": "export const c = 1;\n" } },
    { branch: "master", files: { "m.ts": "export const m = 1;\n" } },
    { branch: "feature", files: {} },
  ]);
  addBareOrigin(directory);
  git(directory, "remote", "set-head", "origin", "master");
  return directory;
}

describe("review files", () => {
  test("SHA range target: the review covers the first commit against the second", async () => {
    const directory = threeCommits();
    const [first, second] = [sha(directory, "feature~1"), sha(directory, "feature")];
    const result = await runCli(directory, `${first.slice(0, 7)}..${second.slice(0, 7)}`);
    expect(result.exitCode).toBe(0);
    expect(result.output.split("\n")).toHaveLength(2);
    expect(result.output).toMatch(
      new RegExp(
        `^${directory}/\\.hawat/reviews/range-${first.slice(0, 7)}-${second.slice(0, 7)}-[0-9a-f]{12}\\.html\\n$`,
      ),
    );
    const model = embeddedModel(reviewPath(result.output));
    expect(model.target).toMatchObject({
      kind: "range",
      base: { sha: first },
      head: { sha: second },
    });
    expect(model.files.map(({ path }) => path)).toEqual(["b.ts"]);
  });

  test("Short SHAs and branch names: the model keeps the labels and the full SHAs", async () => {
    const directory = threeCommits();
    const result = await runCli(directory, "master..feature");
    const model = embeddedModel(reviewPath(result.output));
    expect(model.target).toMatchObject({
      base: { label: "master", sha: sha(directory, "master") },
      head: { label: "feature", sha: sha(directory, "feature") },
    });
    const html = readFileSync(reviewPath(result.output), "utf8");
    expect(html).toContain(`id="hawat-model"`);
    expect(html).toContain("@font-face");
  });

  test("No target reviews current work: commits, staged and unstaged edits and a new file", async () => {
    const directory = featureLeftMaster();
    writeFileSync(join(directory, "b.ts"), "export const b = 2;\n");
    git(directory, "add", "b.ts");
    writeFileSync(join(directory, "c.ts"), "export const c = 2;\n");
    writeFileSync(join(directory, "new.ts"), "export const n = 1;\n");
    const result = await runCli(directory);
    expect(result.exitCode).toBe(0);
    expect(result.output).toMatch(/\/\.hawat\/reviews\/local-[0-9a-f]{12}\.html\n$/);
    const model = embeddedModel(reviewPath(result.output));
    expect(model.target).toMatchObject({
      kind: "local",
      local: true,
      base: { label: "master", sha: sha(directory, "master~2") },
    });
    expect(model.files.map(({ path }) => path)).toEqual(["b.ts", "c.ts", "new.ts"]);
  });

  test("Unchanged work gives the same review file twice", async () => {
    const directory = featureLeftMaster();
    writeFileSync(join(directory, "new.ts"), "export const n = 1;\n");
    const first = await runCli(directory);
    const bytes = readFileSync(reviewPath(first.output));
    const second = await runCli(directory);
    expect(second.output).toBe(first.output);
    expect(readFileSync(reviewPath(second.output))).toEqual(bytes);
  });

  test("On the base branch: only the unstaged edit, against HEAD", async () => {
    const directory = featureLeftMaster();
    git(directory, "checkout", "--quiet", "master");
    writeFileSync(join(directory, "a.ts"), "export const a = 2;\n");
    const model = embeddedModel(reviewPath((await runCli(directory)).output));
    expect(model.target).toMatchObject({ base: { sha: sha(directory, "HEAD") } });
    expect(model.files.map(({ path }) => path)).toEqual(["a.ts"]);
  });

  test("Ignored files stay out, and so does the review's own folder", async () => {
    const directory = featureLeftMaster();
    writeFileSync(join(directory, "ignored.ts"), "export const i = 1;\n");
    writeFileSync(join(directory, "kept.ts"), "export const k = 1;\n");
    await runCli(directory);
    const model = embeddedModel(reviewPath((await runCli(directory)).output));
    expect(model.files.map(({ path }) => path)).toEqual(["b.ts", "kept.ts"]);
  });

  test("Review is git-ignored without touching .gitignore", async () => {
    const directory = featureLeftMaster();
    const ignoreFile = readFileSync(join(directory, ".gitignore"), "utf8");
    const result = await runCli(directory, "master..feature");
    expect(existsSync(reviewPath(result.output))).toBe(true);
    expect(git(directory, "status", "--porcelain")).toBe("");
    expect(readFileSync(join(directory, ".gitignore"), "utf8")).toBe(ignoreFile);
    expect(readFileSync(join(directory, ".git", "info", "exclude"), "utf8")).toMatch(
      /# hawat\n\/\.hawat\/\n$/,
    );
  });

  test("Two reviews at once: both are produced, each identical to running it alone", async () => {
    const directory = threeCommits();
    const ranges = ["feature~1..feature", "master..feature"];
    const runAlone = async (range: string) => {
      const path = reviewPath((await runCli(directory, range)).output);
      return { path, bytes: readFileSync(path) };
    };
    const alone = [await runAlone(ranges[0] ?? ""), await runAlone(ranges[1] ?? "")];
    git(directory, "clean", "-fdXq");
    const together = await Promise.all([
      runCli(directory, ranges[0] ?? ""),
      runCli(directory, ranges[1] ?? ""),
      runCli(directory, ranges[0] ?? ""),
    ]);
    expect(together.map(({ exitCode }) => exitCode)).toEqual([0, 0, 0]);
    const [first, second, third] = together.map(({ output }) => reviewPath(output));
    expect([first, second, third]).toEqual([alone[0]?.path, alone[1]?.path, alone[0]?.path]);
    expect(readFileSync(first ?? "")).toEqual(alone[0]?.bytes);
    expect(readFileSync(second ?? "")).toEqual(alone[1]?.bytes);
    const folder = join(directory, ".hawat", "reviews");
    expect(readdirSync(folder).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });

  test("Clean restores the repository, linked worktrees included", async () => {
    const directory = featureLeftMaster();
    const linked = createTemporaryDirectory();
    git(directory, "worktree", "add", "--quiet", "--detach", join(linked, "wt"), "master");
    const worktree = join(linked, "wt");
    const state = () => ({
      refs: git(directory, "for-each-ref"),
      exclude: readFileSync(join(directory, ".git", "info", "exclude"), "utf8"),
      status: git(directory, "status", "--porcelain", "--ignored"),
      linkedStatus: git(worktree, "status", "--porcelain", "--ignored"),
    });
    const before = state();

    await runCli(directory, "master..feature");
    await runCli(directory, "feature~2..feature");
    await runCli(worktree, "master~1..master");
    expect(existsSync(join(worktree, ".hawat"))).toBe(true);
    expect(existsSync(join(directory, ".hawat"))).toBe(true);

    expect(await runCli(directory, "clean")).toEqual({
      exitCode: 0,
      output: "Removed 3 review files and the .hawat entry in git's local ignore list.\n",
      error: "",
    });
    expect(existsSync(join(worktree, ".hawat"))).toBe(false);
    expect(existsSync(join(directory, ".hawat"))).toBe(false);
    expect(state()).toEqual(before);
    expect((await runCli(directory, "clean")).output).toBe("Nothing to clean.\n");
  });
});

const recording = (problem?: string) => {
  const calls: string[][] = [];
  const launch: Launch = async (command, args) => {
    calls.push([command, ...args]);
    return problem;
  };
  return { calls, launch };
};

describe("opening the review", () => {
  test("No browser over SSH: the review is written and says why nothing opened", async () => {
    const directory = threeCommits();
    const { calls, launch } = recording();
    const result = await runCliWithOptions(
      { launch, environmentVariables: { SSH_CONNECTION: "1 2 3 4", DISPLAY: ":0" } },
      directory,
      "master..feature",
    );
    expect(result.exitCode).toBe(0);
    expect(existsSync(reviewPath(result.output))).toBe(true);
    expect(calls).toEqual([]);
    expect(result.error).toContain(
      "Not opening a browser here (SSH session). Open the file above.\n",
    );
  });

  test("No browser on request: written, path printed, nothing opened, nothing said", async () => {
    const directory = threeCommits();
    const { calls, launch } = recording();
    const result = await runCliWithOptions(
      { launch, environmentVariables: { DISPLAY: ":0" } },
      directory,
      "master..feature",
      "--no-open",
    );
    expect(existsSync(reviewPath(result.output))).toBe(true);
    expect(calls).toEqual([]);
    expect(result.error).not.toContain("browser");
  });

  test("With a display the review opens in the default browser", async () => {
    const directory = threeCommits();
    const { calls, launch } = recording();
    const result = await runCliWithOptions(
      { launch, environmentVariables: { DISPLAY: ":0" } },
      directory,
      "master..feature",
    );
    expect(calls).toEqual([["xdg-open", reviewPath(result.output)]]);
    expect(result.error).not.toContain("browser");
  });

  test("An opener that fails leaves exit code 0", async () => {
    const directory = threeCommits();
    const { launch } = recording("4");
    const result = await runCliWithOptions(
      { launch, environmentVariables: { DISPLAY: ":0" } },
      directory,
      "master..feature",
    );
    expect(result.exitCode).toBe(0);
    expect(result.error).toContain("Couldn't open a browser (xdg-open 4). Open the file above.\n");
  });

  test("a viewer that isn't built stops before anything is written", async () => {
    const directory = threeCommits();
    const result = await runCliWithOptions(
      { hawatRoot: createTemporaryDirectory() },
      directory,
      "master..feature",
    );
    expect(result).toEqual({
      exitCode: 1,
      output: "",
      error:
        "Hawat's review page hasn't been built yet. Run pnpm install in your Hawat clone to build it.\n",
    });
    expect(existsSync(join(directory, ".hawat"))).toBe(false);
  });
});
