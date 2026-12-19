import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ChangeModel } from "../core/model/change-model.ts";
import type { GitRepository } from "../core/git/git-repository.ts";
import { commonGitDirectory, ensureExcludeEntry } from "./exclude.ts";

export const reviewsFolder = join(".hawat", "reviews");

// `pr-<n>-<fingerprint>`, `range-<base 7>-<head 7>-<fingerprint>` or `local-<fingerprint>`.
export function reviewName(model: ChangeModel): string {
  const { target, fingerprint } = model;
  if (target.kind === "pull-request") return `pr-${target.number}-${fingerprint}`;
  if (target.kind === "range") {
    return `range-${target.base.sha.slice(0, 7)}-${target.head.sha.slice(0, 7)}-${fingerprint}`;
  }
  return `local-${fingerprint}`;
}

let temporaryFiles = 0;

// Writes the review into the worktree's `.hawat/reviews/`, git-ignored through the shared exclude
// file, and returns its absolute path. The file appears complete or not at all: it is written
// beside its final name and renamed.
export async function writeReview(
  repository: GitRepository,
  model: ChangeModel,
  html: string,
): Promise<string> {
  await ensureExcludeEntry(await commonGitDirectory(repository));
  const folder = join(repository.rootDirectory, reviewsFolder);
  await mkdir(folder, { recursive: true });
  const name = `${reviewName(model)}.html`;
  const temporary = join(folder, `.${name}.${process.pid}.${(temporaryFiles += 1)}.tmp`);
  await writeFile(temporary, html);
  const path = join(folder, name);
  await rename(temporary, path);
  return path;
}
