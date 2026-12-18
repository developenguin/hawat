import { tmpdir } from "node:os";
import { describe, expect, test } from "vitest";
import { runCli } from "./run-cli.ts";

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
});
