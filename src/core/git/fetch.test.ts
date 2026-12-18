import { describe, expect, test } from "vitest";
import type { CommandResult, CommandRunner } from "./command-runner.ts";
import { CommitNotOnRemoteError, fetchCommits } from "./fetch.ts";
import { GitRepository } from "./git-repository.ts";

async function repositoryWithFetchResults(fetchStderrs: string[]) {
  const fetchCalls: string[][] = [];
  const runner: CommandRunner = async ({ args }): Promise<CommandResult> => {
    if (args[0] === "fetch") {
      fetchCalls.push([...args]);
      const stderr = fetchStderrs.shift() ?? "";
      return { exitCode: stderr === "" ? 0 : 128, stdout: Buffer.from(""), stderr };
    }
    const stdout = { "--version": "git version 2.43.0\n", rev: "/repository\n" }[
      args[0] === "--version" ? "--version" : "rev"
    ];
    return { exitCode: 0, stdout: Buffer.from(stdout), stderr: "" };
  };
  return { repository: await GitRepository.open(runner, "/repository"), fetchCalls };
}

const request = {
  remote: "origin",
  refspecs: ["+abc:refs/hawat/x"],
  what: "PR #42",
  shortSha: "abc1234",
};

describe("fetching", () => {
  test("fetches without touching remote-tracking branches, tags or FETCH_HEAD", async () => {
    const { repository, fetchCalls } = await repositoryWithFetchResults([""]);
    await fetchCommits(repository, request);
    expect(fetchCalls).toEqual([
      [
        "fetch",
        "--quiet",
        "--no-tags",
        "--no-write-fetch-head",
        "--refmap=",
        "--no-auto-gc",
        "--no-auto-maintenance",
        "--no-recurse-submodules",
        "origin",
        "+abc:refs/hawat/x",
      ],
    ]);
  });

  test("retries once when another run holds the ref lock", async () => {
    const { repository, fetchCalls } = await repositoryWithFetchResults([
      "error: cannot lock ref 'refs/hawat/x'",
      "",
    ]);
    await fetchCommits(repository, request);
    expect(fetchCalls).toHaveLength(2);
  });

  test.each([
    [
      "Fetch: access denied",
      "fatal: unable to access 'https://github.com/a/b/': The requested URL returned error: 403",
      "origin refused access while fetching PR #42. Check your git credentials for it.",
    ],
    [
      "Fetch: remote unreachable",
      "fatal: unable to access 'https://github.com/a/b/': Could not resolve host: github.com",
      "Couldn't reach origin to fetch PR #42. Check your connection, or review commits you already have: hawat <base>..<head>",
    ],
    [
      "Remote refuses fetching by SHA",
      "error: Server does not allow request for unadvertised object abc",
      "origin doesn't allow fetching commit abc1234 directly. Fetch a branch that contains it, then try again.",
    ],
    [
      "Fetch: any other failure",
      "\nwarning: redirecting to https://example.com/\nfatal: the remote end hung up unexpectedly\n",
      "Couldn't fetch PR #42 from origin: the remote end hung up unexpectedly",
    ],
  ])("%s", async (_situation, stderr, message) => {
    const { repository } = await repositoryWithFetchResults([stderr]);
    await expect(fetchCommits(repository, request)).rejects.toThrow(message);
  });

  test("a commit the remote doesn't have is reported as such, even when its SHA contains 403", async () => {
    const { repository } = await repositoryWithFetchResults([
      "fatal: remote error: upload-pack: not our ref 4031ddd0000000000000000000000000000000",
    ]);
    await expect(fetchCommits(repository, request)).rejects.toBeInstanceOf(CommitNotOnRemoteError);
  });
});
