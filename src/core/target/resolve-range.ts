import { CommitNotOnRemoteError, fetchCommits } from "../git/fetch.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { defaultRemote } from "../git/remotes.ts";
import { problems } from "../problems.ts";
import type { Target } from "./parse-target.ts";

export type Revision = { commit: string; label: string };

export type PullRequestDetails = {
  number: number;
  title: string;
  description: string;
  url: string;
};

export type ResolvedTarget = { base: Revision; head: Revision; pullRequest?: PullRequestDetails };

export type ReportProgress = (line: string) => void;

type RangeTarget = Extract<Target, { kind: "range" }>;

export const fullShaPattern = /^[0-9a-f]{40}$/i;

export async function resolveRange(
  repository: GitRepository,
  target: RangeTarget,
  reportProgress: ReportProgress,
): Promise<ResolvedTarget> {
  const left = await resolveRevision(repository, target.left, reportProgress);
  const head = await resolveRevision(repository, target.right, reportProgress);
  if (!target.fromMergeBase) return { base: left, head };

  const mergeBase = await findCommonCommit(repository, left, head);
  return {
    base: { commit: mergeBase, label: `merge-base of ${left.label} and ${head.label}` },
    head,
  };
}

export async function findCommonCommit(
  repository: GitRepository,
  first: Revision,
  second: Revision,
): Promise<string> {
  const mergeBase = await repository.findMergeBase(first.commit, second.commit);
  if (mergeBase !== undefined) return mergeBase;
  if (await repository.isShallow()) throw problems.shallowWithoutCommonCommit();
  throw problems.noCommonHistory(first.label, second.label);
}

async function resolveRevision(
  repository: GitRepository,
  revision: string,
  reportProgress: ReportProgress,
): Promise<Revision> {
  const commit =
    (await repository.resolveCommit(revision)) ??
    (fullShaPattern.test(revision)
      ? await fetchMissingCommit(repository, revision.toLowerCase(), reportProgress)
      : undefined);
  if (commit === undefined) throw problems.revisionNotFound(revision);
  return { commit, label: revision };
}

async function fetchMissingCommit(
  repository: GitRepository,
  sha: string,
  reportProgress: ReportProgress,
): Promise<string | undefined> {
  const remote = await defaultRemote(repository);
  if (remote === undefined) return undefined;
  const shortSha = sha.slice(0, 7);
  reportProgress(`Fetching commit ${shortSha} from ${remote} …`);
  try {
    await fetchCommits(repository, {
      remote,
      refspecs: [`+${sha}:refs/hawat/commit/${sha}`],
      what: `commit ${shortSha}`,
      shortSha,
    });
  } catch (error) {
    if (error instanceof CommitNotOnRemoteError) return undefined;
    throw error;
  }
  return repository.resolveCommit(sha);
}
