import type { GitRepository } from "../core/git/git-repository.ts";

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
  return describeRemoved([[refs.length, "fetched ref", "fetched refs"]]);
}

type RemovedCount = readonly [count: number, singular: string, plural: string];

export function describeRemoved(counts: readonly RemovedCount[]): string {
  const parts = counts
    .filter(([count]) => count > 0)
    .map(([count, singular, plural]) => `${count} ${count === 1 ? singular : plural}`);
  if (parts.length === 0) return "Nothing to clean.";
  const last = parts.pop();
  return `Removed ${parts.length > 0 ? `${parts.join(", ")} and ${last}` : last}.`;
}
