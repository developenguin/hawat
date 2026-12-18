import { problems } from "../problems.ts";
import type { GitRepository } from "./git-repository.ts";

export type FetchRequest = {
  remote: string;
  refspecs: readonly string[];
  // Shown in messages: "PR #42" or "commit a1b2c3d".
  what: string;
  shortSha: string;
};

// The empty --refmap keeps remote-tracking branches untouched (R5).
const fetchOptions = [
  "--quiet",
  "--no-tags",
  "--no-write-fetch-head",
  "--refmap=",
  "--no-auto-gc",
  "--no-auto-maintenance",
  "--no-recurse-submodules",
];

const deniedPatterns = [
  "Permission denied",
  "Authentication failed",
  "error: 403",
  "Repository not found",
];
const refusedShaPatterns = [/does not allow request for unadvertised object/, /want .* not valid/];
const unreachablePatterns = [
  "Could not resolve host",
  "Connection refused",
  "Connection timed out",
  "Network is unreachable",
  "unable to access",
];

export class CommitNotOnRemoteError extends Error {}

export async function fetchCommits(repository: GitRepository, request: FetchRequest) {
  const args = ["fetch", ...fetchOptions, request.remote, ...request.refspecs];
  let result = await repository.run(args);
  // A concurrent run can hold the ref lock; one retry is enough for it to finish.
  if (result.exitCode !== 0 && result.stderr.includes("cannot lock ref")) {
    result = await repository.run(args);
  }
  if (result.exitCode === 0) return;

  const { stderr } = result;
  const { remote, what } = request;
  // Checked first: git echoes the requested SHA here, which can contain other patterns' text.
  if (stderr.includes("not our ref")) throw new CommitNotOnRemoteError(stderr);
  if (deniedPatterns.some((pattern) => stderr.includes(pattern))) {
    throw problems.fetchDenied(remote, what);
  }
  if (refusedShaPatterns.some((pattern) => pattern.test(stderr))) {
    throw problems.fetchRefusedBySha(remote, request.shortSha);
  }
  if (unreachablePatterns.some((pattern) => stderr.includes(pattern))) {
    throw problems.fetchUnreachable(remote, what);
  }
  const lines = stderr.split("\n").filter((line) => line.trim() !== "");
  const firstLine = lines.find((line) => !line.startsWith("warning:")) ?? lines[0] ?? "";
  throw problems.fetchFailed(what, remote, firstLine.replace(/^(fatal|error): /, ""));
}
