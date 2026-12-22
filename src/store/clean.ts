import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import type { GitRepository } from "../core/git/git-repository.ts";
import { commonGitDirectory, removeExcludeEntries } from "./exclude.ts";
import { reviewsFolder } from "./store.ts";

// Removes everything Hawat added to the repository: fetched refs, `.hawat/` in every worktree and
// its exclude entry.
export async function clean(repository: GitRepository): Promise<string> {
  const refs = (await repository.runOrThrow(["for-each-ref", "--format=%(refname)", "refs/hawat/"]))
    .toString("utf8")
    .split("\n")
    .filter(Boolean);
  if (refs.length > 0) {
    await repository.runOrThrow(
      ["update-ref", "--stdin"],
      refs.map((ref) => `delete ${ref}\n`).join(""),
    );
  }
  const worktrees = await worktreeRoots(repository);
  const counts = await Promise.all(
    worktrees.map(async (worktree) => {
      const reviews = await countReviews(join(worktree, reviewsFolder));
      await rm(join(worktree, ".hawat"), { recursive: true, force: true });
      return reviews;
    }),
  );
  const reviewFiles = counts.reduce((sum, count) => sum + count, 0);
  const entries = await removeExcludeEntries(await commonGitDirectory(repository));
  return describeRemoved(
    [
      [reviewFiles, "review file", "review files"],
      [refs.length, "downloaded PR copy", "downloaded PR copies"],
    ],
    entries > 0,
  );
}

async function worktreeRoots(repository: GitRepository): Promise<string[]> {
  const output = await repository.runOrThrow(["worktree", "list", "--porcelain"]);
  return output
    .toString("utf8")
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
}

const countReviews = (folder: string) =>
  readdir(folder).then(
    (names) => names.filter((name) => name.endsWith(".html") && !name.startsWith(".")).length,
    () => 0,
  );

type RemovedCount = readonly [count: number, singular: string, plural: string];

export function describeRemoved(counts: readonly RemovedCount[], excludeEntry = false): string {
  const parts = counts
    .filter(([count]) => count > 0)
    .map(([count, singular, plural]) => `${count} ${count === 1 ? singular : plural}`);
  if (excludeEntry) parts.push("the .hawat entry in git's local ignore list");
  if (parts.length === 0) return "Nothing to clean.";
  const last = parts.pop();
  return `Removed ${parts.length > 0 ? `${parts.join(", ")} and ${last}` : last}.`;
}
