import type { ReportProgress } from "../target/resolve-range.ts";
import type { GitRepository } from "../git/git-repository.ts";
import type { FileChange } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";
import { listCommitFiles, readEntryBytes } from "../snapshot/commit-snapshot.ts";
import { describeChange } from "./describe-change.ts";
import { pairFiles } from "./pair-files.ts";

// Changed files between two commits, sorted by path. Only changed files' bytes are read.
export async function collectFileChanges(
  repository: GitRepository,
  baseCommit: string,
  headCommit: string,
  reportProgress: ReportProgress,
): Promise<FileChange[]> {
  const baseFiles = await listCommitFiles(repository, baseCommit);
  const headFiles = await listCommitFiles(repository, headCommit);
  reportProgress(
    `Reading ${baseFiles.length} files at ${baseCommit.slice(0, 7)} and ${headFiles.length} files at ${headCommit.slice(0, 7)} …`,
  );
  const pairs = pairFiles(baseFiles, headFiles);
  reportProgress(`Comparing ${pairs.length} changed files …`);
  const entries = pairs.flatMap((pair) => [
    ...("base" in pair ? [pair.base] : []),
    ...("head" in pair ? [pair.head] : []),
  ]);
  const contents = await readEntryBytes(repository, entries);
  return pairs
    .map((pair) =>
      describeChange(pair, (entry) => {
        const bytes = contents.get(entry.objectId);
        if (bytes === undefined) throw new Error(`No content read for ${entry.path}`);
        return bytes;
      }),
    )
    .toSorted((first, second) => compareUtf8(first.path, second.path));
}
