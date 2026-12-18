import { afterAll, describe, expect, test } from "vitest";
import {
  createTemporaryDirectory,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCli } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

describe("errors", () => {
  test("Not a repository", async () => {
    const result = await runCli(createTemporaryDirectory());
    expect(result).toEqual({
      exitCode: 1,
      output: "",
      error:
        "This folder isn't in a git repository. Run hawat inside the repository you want to review.\n",
    });
  });

  test("Invalid target", async () => {
    const result = await runCli(createTemporaryDirectory(), "banana");
    expect(result.exitCode).toBe(2);
    expect(result.error).toBe(
      `"banana" isn't a PR number, github.com PR URL or range. Use hawat 42, hawat <PR URL> or hawat <base>..<head>.\n`,
    );
  });

  test("No commits yet", async () => {
    const repository = createTemporaryDirectory();
    git(repository, "init", "--quiet");
    const result = await runCli(repository, "HEAD~1..HEAD");
    expect(result.exitCode).toBe(1);
    expect(result.error).toBe(
      "This repository has no commits yet, so there's nothing to compare.\n",
    );
  });
});
