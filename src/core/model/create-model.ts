import { collectFileChanges } from "../changes/collect-changes.ts";
import type { FileSystem } from "../file-system.ts";
import type { GitRepository } from "../git/git-repository.ts";
import { loadParsers } from "../parsing/parsers.ts";
import { contractChanges } from "../contracts/compare-contracts.ts";
import { buildGraph } from "../graph/build-graph.ts";
import { problems } from "../problems.ts";
import { commitSnapshot } from "../snapshot/commit-snapshot.ts";
import { workingTreeSnapshot } from "../snapshot/working-tree-snapshot.ts";
import type { ResolvedCurrentWork } from "../target/resolve-current-work.ts";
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
  const base = await commitSnapshot(repository, resolved.base.commit);
  const head = await commitSnapshot(repository, resolved.head.commit);
  const parsers = await loadParsers();
  const files = await collectFileChanges(base, head, parsers, reportProgress);
  if (files.length === 0) throw problems.nothingToReview(resolved.base.label, resolved.head.label);
  const graph = await buildGraph(base, head, files, parsers);
  return buildChangeModel({
    ...build,
    target: modelTarget(resolved),
    files,
    captures: parsers.captures,
    ...graph,
    contracts: contractChanges(files, parsers),
  });
}

export async function createLocalChangeModel(
  repository: GitRepository,
  fileSystem: FileSystem,
  resolved: ResolvedCurrentWork,
  build: Build,
  reportProgress: ReportProgress,
): Promise<ChangeModel> {
  const base = await commitSnapshot(repository, resolved.base.commit);
  const head = await workingTreeSnapshot(repository, fileSystem, base.entries);
  const parsers = await loadParsers();
  const files = await collectFileChanges(base, head, parsers, reportProgress);
  if (files.length === 0) throw problems.nothingToReview(resolved.base.label, resolved.head.label);
  const target: Target = {
    kind: "local",
    base: { sha: resolved.base.commit, label: resolved.base.label },
    head: resolved.head,
    local: true,
  };
  const graph = await buildGraph(base, head, files, parsers);
  return buildChangeModel({
    ...build,
    target,
    files,
    captures: parsers.captures,
    ...graph,
    contracts: contractChanges(files, parsers),
  });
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
