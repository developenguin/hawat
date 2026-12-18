import type { GitRepository } from "../git/git-repository.ts";
import { problems } from "../problems.ts";
import type { Target } from "./parse-target.ts";

export type Revision = { commit: string; label: string };

export type ResolvedTarget = { base: Revision; head: Revision };

type RangeTarget = Extract<Target, { kind: "range" }>;

export async function resolveRange(
  repository: GitRepository,
  target: RangeTarget,
): Promise<ResolvedTarget> {
  const left = await resolveRevision(repository, target.left);
  const head = await resolveRevision(repository, target.right);
  if (!target.fromMergeBase) return { base: left, head };

  const mergeBase = await repository.findMergeBase(left.commit, head.commit);
  if (mergeBase === undefined) {
    if (await repository.isShallow()) throw problems.shallowWithoutCommonCommit();
    throw problems.noCommonHistory(left.label, head.label);
  }
  return {
    base: { commit: mergeBase, label: `merge-base of ${left.label} and ${head.label}` },
    head,
  };
}

async function resolveRevision(repository: GitRepository, revision: string): Promise<Revision> {
  const commit = await repository.resolveCommit(revision);
  if (commit === undefined) throw problems.revisionNotFound(revision);
  return { commit, label: revision };
}
