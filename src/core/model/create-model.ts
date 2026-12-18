import { collectFileChanges } from "../changes/collect-changes.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { problems } from "../problems.ts";
import type { ReportProgress, ResolvedTarget } from "../target/resolve-range.ts";
import { buildChangeModel } from "./build-model.ts";
import type { ChangeModel, Target } from "./change-model.ts";

export type Build = { hawatVersion: string; buildHash: string };

export async function createChangeModel(
  repository: GitRepository,
  resolved: ResolvedTarget,
  build: Build,
  reportProgress: ReportProgress,
): Promise<ChangeModel> {
  const files = await collectFileChanges(
    repository,
    resolved.base.commit,
    resolved.head.commit,
    reportProgress,
  );
  if (files.length === 0) throw problems.nothingToReview(resolved.base.label, resolved.head.label);
  return buildChangeModel({ ...build, target: modelTarget(resolved), files });
}

export function modelTarget({ base, head, pullRequest }: ResolvedTarget): Target {
  const revisions = {
    base: { sha: base.commit, label: base.label },
    head: { sha: head.commit, label: head.label },
    local: false,
  } as const;
  return pullRequest === undefined
    ? { kind: "range", ...revisions }
    : { kind: "pull-request", ...pullRequest, ...revisions };
}
