import type { GitRepository } from "../git/git-repository.ts";
import { defaultRemote } from "../git/remotes.ts";
import { problems } from "../problems.ts";
import { findCommonCommit, type Revision } from "./resolve-range.ts";

export type ResolvedCurrentWork = {
  base: Revision;
  head: { label: "working tree" };
  local: true;
};

// The comparison point is the last commit the current branch shares with the remote's default
// branch; on that branch itself, with a detached HEAD, or without a remote, it is HEAD.
export async function resolveCurrentWork(repository: GitRepository): Promise<ResolvedCurrentWork> {
  return {
    base: await resolveComparisonPoint(repository),
    head: { label: "working tree" },
    local: true,
  };
}

async function resolveComparisonPoint(repository: GitRepository): Promise<Revision> {
  const headCommit = await repository.resolveCommit("HEAD");
  if (headCommit === undefined) throw new Error("HEAD doesn't resolve");
  const atHead = { commit: headCommit, label: "HEAD" };

  const remote = await defaultRemote(repository);
  if (remote === undefined) return atHead;
  const branch = await currentBranch(repository);
  if (branch === undefined) return atHead;
  const baseBranch = await defaultBranchOf(repository, remote);
  if (branch === baseBranch) return atHead;

  const baseCommit = await repository.resolveCommit(`refs/remotes/${remote}/${baseBranch}`);
  if (baseCommit === undefined) throw problems.baseBranchUnknown(remote);
  const commit = await findCommonCommit(
    repository,
    { commit: baseCommit, label: baseBranch },
    atHead,
  );
  return { commit, label: baseBranch };
}

async function defaultBranchOf(repository: GitRepository, remote: string): Promise<string> {
  const prefix = `refs/remotes/${remote}/`;
  const result = await repository.run(["symbolic-ref", "--quiet", `${prefix}HEAD`]);
  const target = result.stdout.toString("utf8").trim();
  if (result.exitCode !== 0 || !target.startsWith(prefix)) throw problems.baseBranchUnknown(remote);
  return target.slice(prefix.length);
}

async function currentBranch(repository: GitRepository): Promise<string | undefined> {
  const result = await repository.run(["symbolic-ref", "--quiet", "HEAD"]);
  const target = result.stdout.toString("utf8").trim();
  return result.exitCode === 0 ? target.replace(/^refs\/heads\//, "") : undefined;
}
