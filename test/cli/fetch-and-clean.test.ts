import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import {
  cloneWithoutFeatureBranch,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCli } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

describe("fetching range commits and cleaning up", () => {
  test("Missing range commit is fetched into refs/hawat only, and clean removes it", async () => {
    const { clone, base, head } = cloneWithoutFeatureBranch();
    const userRefsBefore = git(clone, "for-each-ref", "refs/remotes", "refs/heads");

    const result = await runCli(clone, `${base}..${head}`);

    expect(result.error).toBe(
      [
        `Fetching commit ${head.slice(0, 7)} from origin …`,
        `Reading 1 files at ${base.slice(0, 7)} and 2 files at ${head.slice(0, 7)} …`,
        "Comparing 1 changed files …",
        "Writing review …",
        "Not opening a browser here (no display). Open the file above.\n",
      ].join("\n"),
    );
    expect(result.exitCode).toBe(0);
    expect(existsSync(result.output.trimEnd())).toBe(true);
    expect(git(clone, "rev-parse", `refs/hawat/commit/${head}`).trim()).toBe(head);
    expect(git(clone, "for-each-ref", "refs/remotes", "refs/heads")).toBe(userRefsBefore);
    expect(existsSync(join(clone, ".git", "FETCH_HEAD"))).toBe(false);

    expect(await runCli(clone, "clean")).toEqual({
      exitCode: 0,
      output:
        "Removed 1 review file, 1 downloaded PR copy and the .hawat entry in git's local ignore list.\n",
      error: "",
    });
    expect(git(clone, "for-each-ref", "refs/hawat")).toBe("");
    expect((await runCli(clone, "clean")).output).toBe("Nothing to clean.\n");
  });

  test("a full SHA the remote doesn't have is not found", async () => {
    const { clone, base } = cloneWithoutFeatureBranch();
    const missing = "d".repeat(40);
    expect((await runCli(clone, `${base}..${missing}`)).error).toContain(
      `Couldn't find ${missing}. Check the name, or fetch it with git fetch.\n`,
    );
  });

  test("a full SHA with no remote to fetch from is not found", async () => {
    const { clone, base } = cloneWithoutFeatureBranch();
    git(clone, "remote", "remove", "origin");
    const missing = "d".repeat(40);
    expect((await runCli(clone, `${base}..${missing}`)).error).toBe(
      `Couldn't find ${missing}. Check the name, or fetch it with git fetch.\n`,
    );
  });
});
