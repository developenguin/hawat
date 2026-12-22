import { tmpdir } from "node:os";
import { afterAll, describe, expect, test } from "vitest";
import {
  addBareOrigin,
  buildFixtureRepository,
  createTemporaryDirectory,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCli } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

describe("errors", () => {
  test("Not a repository", async () => {
    const result = await runCli(tmpdir());
    expect(result).toEqual({
      exitCode: 1,
      output: "",
      error:
        "This folder isn't in a git repository. Run hawat inside the repository you want to review.\n",
    });
  });

  test("Invalid target", async () => {
    const result = await runCli(tmpdir(), "banana");
    expect(result.exitCode).toBe(2);
    expect(result.error).toBe(
      `"banana" isn't a PR number, github.com PR URL or range. Use hawat 42, hawat <PR URL> or hawat <base>..<head>.\n`,
    );
  });

  test("Unknown revision in a range", async () => {
    const repository = buildFixtureRepository([{ files: { "a.ts": "a" } }]);
    const result = await runCli(repository, "master..no-such-branch");
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe(
      "Couldn't find no-such-branch. Check the name, or fetch it with git fetch.\n",
    );
  });

  test("Short SHA not in the clone", async () => {
    const repository = buildFixtureRepository([{ files: { "a.ts": "a" } }]);
    const existing = git(repository, "rev-parse", "--short=7", "HEAD").trim();
    const missing = existing.startsWith("e4f5a6b") ? "e4f5a6c" : "e4f5a6b";
    const result = await runCli(repository, `${existing}..${missing}`);
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe(
      `Couldn't find ${missing}. Check the name, or fetch it with git fetch.\n`,
    );
  });

  test("No common history", async () => {
    const repository = buildFixtureRepository([
      { files: { "a.ts": "a" } },
      { branch: "orphan", from: null, files: { "b.ts": "b" } },
    ]);
    const result = await runCli(repository, "master...orphan");
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe(
      "master and orphan share no history, so there's nothing to compare them against.\n",
    );
  });

  test("Shallow clone without the common commit", async () => {
    const origin = addBareOrigin(
      buildFixtureRepository([
        { files: { "a.ts": "a" } },
        { files: { "a.ts": "a2" } },
        { branch: "feature", from: "master~1", files: { "b.ts": "b" } },
      ]),
    );
    const clone = createTemporaryDirectory();
    git(clone, "clone", "--quiet", "--depth=1", "--no-single-branch", `file://${origin}`, ".");
    const result = await runCli(clone, "origin/master...origin/feature");
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe(
      "This clone only has part of the history, so the commit both sides share isn't here. Run git fetch --unshallow to download the rest, then try again.\n",
    );
  });

  test("A range reads both snapshots, writes the review and prints its path", async () => {
    const repository = buildFixtureRepository([
      { files: { "a.ts": "a" } },
      { files: { "b.ts": "b" } },
    ]);
    const short = (revision: string) => git(repository, "rev-parse", "--short=7", revision).trim();
    const result = await runCli(repository, "HEAD~1..HEAD");
    expect(result.exitCode).toBe(0);
    expect(result.error).toBe(
      `Reading 1 files at ${short("HEAD~1")} and 2 files at ${short("HEAD")} …\nComparing 1 changed files …\nWriting review …\nNot opening a browser here (no display). Open the file above.\n`,
    );
    expect(result.output).toMatch(
      new RegExp(
        `^${repository}/\\.hawat/reviews/range-${short("HEAD~1")}-${short("HEAD")}-[0-9a-f]{12}\\.html\\n$`,
      ),
    );
  });

  test("Range with no differences", async () => {
    const repository = buildFixtureRepository([{ files: { "a.ts": "a" } }]);
    const sha = git(repository, "rev-parse", "--short=7", "HEAD").trim();
    expect(await runCli(repository, `${sha}..${sha}`)).toEqual({
      exitCode: 1,
      output: "",
      error: `Reading 1 files at ${sha} and 1 files at ${sha} …\nComparing 0 changed files …\nThere are no changes to review between ${sha} and ${sha}.\n`,
    });
  });
});
