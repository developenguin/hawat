import { CommandNotFoundError, type CommandRunner } from "../git/command-runner.ts";
import { CommitNotOnRemoteError, fetchCommits } from "../git/fetch.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { remoteFor } from "../git/remotes.ts";
import { problems } from "../problems.ts";
import type { Target } from "../target/parse-target.ts";
import {
  findCommonCommit,
  fullShaPattern,
  type ReportProgress,
  type ResolvedTarget,
} from "../target/resolve-range.ts";

type PullRequestTarget = Extract<Target, { kind: "pull-request" }>;

const viewFields =
  "number,title,body,url,state,baseRefName,headRefName,baseRefOid,headRefOid,mergeCommit";
const notFoundPatterns = ["Could not resolve to a PullRequest", "no pull requests found"];
const unreachablePatterns = [
  "dial tcp",
  "no such host",
  "connection refused",
  "timeout",
  "could not connect",
  "error connecting to",
];
const githubRepositoryPattern = /github\.com\/([^/?#]+\/[^/?#]+)\/pull\//i;

const short = (sha: string) => sha.slice(0, 7);

const isUnreachable = (text: string) =>
  unreachablePatterns.some((pattern) => text.toLowerCase().includes(pattern));

const field = (container: unknown, key: string): unknown =>
  typeof container === "object" && container !== null ? Reflect.get(container, key) : undefined;

export async function resolvePullRequest(
  repository: GitRepository,
  runCommand: CommandRunner,
  target: PullRequestTarget,
  reportProgress: ReportProgress,
): Promise<ResolvedTarget> {
  const runGh = async (args: string[]) => {
    try {
      return await runCommand({ command: "gh", args, workingDirectory: repository.rootDirectory });
    } catch (error) {
      if (error instanceof CommandNotFoundError) throw problems.githubCliNotInstalled();
      throw error;
    }
  };

  reportProgress(`Resolving PR #${target.number} …`);
  const result = await runGh([
    "pr",
    "view",
    target.url ?? String(target.number),
    "--json",
    viewFields,
  ]);
  if (result.exitCode !== 0) {
    throw await classifyViewFailure(result.stderr, target, runGh);
  }
  const pullRequest = parsePullRequestView(result.stdout.toString("utf8"));

  if (pullRequest.state !== "OPEN") {
    // A merged PR's base branch contains its head, so only the merge commit shows its changes.
    // Full SHAs: Hawat fetches a missing range side only when it is one.
    const merge = pullRequest.mergeCommitOid;
    throw problems.pullRequestNotOpen(
      pullRequest.number,
      pullRequest.state.toLowerCase(),
      merge === undefined
        ? `${pullRequest.baseRefOid}...${pullRequest.headRefOid}`
        : `${merge}^1..${merge}`,
    );
  }

  const ownerAndRepository = githubRepositoryPattern.exec(pullRequest.url)?.[1];
  if (ownerAndRepository === undefined) {
    throw new Error(`gh returned a PR outside github.com: ${pullRequest.url}`);
  }
  const remote = await remoteFor(repository, `github.com/${ownerAndRepository}`);
  if (remote === undefined) {
    throw problems.pullRequestFromOtherRepository(pullRequest.url, ownerAndRepository);
  }

  const sides = [
    ["head", pullRequest.headRefOid],
    ["base", pullRequest.baseRefOid],
  ] as const;
  const localCommits = await Promise.all(sides.map(([, sha]) => repository.resolveCommit(sha)));
  const missing = sides.filter((_side, index) => localCommits[index] === undefined);
  const refspecs = missing.map(
    ([side, sha]) => `+${sha}:refs/hawat/pull/${pullRequest.number}/${side}`,
  );
  if (missing[0] !== undefined) {
    const what = `PR #${pullRequest.number}`;
    reportProgress(`Fetching ${what} from ${remote} …`);
    const shortSha = missing.map(([, sha]) => short(sha)).join(" or ");
    try {
      await fetchCommits(repository, { remote, refspecs, what, shortSha });
    } catch (error) {
      if (!(error instanceof CommitNotOnRemoteError)) throw error;
      // The PR moved after gh looked it up, or the remote is a mirror without its commits.
      throw problems.fetchFailed(what, remote, `${remote} doesn't have commit ${shortSha}`);
    }
  }

  const base = { commit: pullRequest.baseRefOid, label: pullRequest.baseRefName };
  const head = { commit: pullRequest.headRefOid, label: pullRequest.headRefName };
  return {
    base: { commit: await findCommonCommit(repository, base, head), label: base.label },
    head,
    pullRequest: {
      number: pullRequest.number,
      title: pullRequest.title,
      description: pullRequest.description,
      url: pullRequest.url,
    },
  };
}

async function classifyViewFailure(
  stderr: string,
  target: PullRequestTarget,
  runGh: (args: string[]) => ReturnType<CommandRunner>,
): Promise<Error> {
  const authentication = await runGh(["auth", "status", "--hostname", "github.com"]);
  if (authentication.exitCode !== 0) {
    // gh auth status also fails offline, when it can't check the token.
    const authenticationOutput = `${authentication.stdout.toString("utf8")}${authentication.stderr}`;
    if (isUnreachable(authenticationOutput)) return problems.githubUnreachable(target.number);
    return problems.githubCliNotSignedIn();
  }
  if (stderr.includes("gh repo set-default")) return problems.githubCliNoDefaultRepository();
  if (notFoundPatterns.some((pattern) => stderr.includes(pattern))) {
    return problems.pullRequestNotFound(target.number, await repositoryName(target, runGh));
  }
  if (isUnreachable(stderr)) return problems.githubUnreachable(target.number);
  return new Error(`gh pr view failed: ${stderr}`);
}

async function repositoryName(
  target: PullRequestTarget,
  runGh: (args: string[]) => ReturnType<CommandRunner>,
): Promise<string | undefined> {
  if (target.url !== undefined) return githubRepositoryPattern.exec(target.url)?.[1];
  const result = await runGh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]);
  return result.exitCode === 0 ? result.stdout.toString("utf8").trim() : undefined;
}

// Validates gh's JSON field by field: it is input from another program.
function parsePullRequestView(json: string) {
  const value: unknown = JSON.parse(json);
  const text = (key: string, container: unknown = value): string => {
    const fieldValue = field(container, key);
    if (typeof fieldValue !== "string") throw new Error(`gh pr view returned no ${key}`);
    return fieldValue;
  };
  const number = field(value, "number");
  if (typeof number !== "number" || !Number.isInteger(number) || number < 1) {
    throw new Error("gh pr view returned no PR number");
  }
  const commit = (key: string, container: unknown = value): string => {
    const sha = text(key, container);
    if (!fullShaPattern.test(sha)) throw new Error(`gh pr view returned no commit for ${key}`);
    return sha.toLowerCase();
  };
  const mergeCommit = field(value, "mergeCommit");
  return {
    number,
    title: text("title"),
    // GitHub keeps the line endings of whatever wrote the description.
    description: text("body").replaceAll("\r\n", "\n"),
    url: text("url"),
    state: text("state"),
    baseRefName: text("baseRefName"),
    headRefName: text("headRefName"),
    baseRefOid: commit("baseRefOid"),
    headRefOid: commit("headRefOid"),
    mergeCommitOid: mergeCommit === null ? undefined : commit("oid", mergeCommit),
  };
}
