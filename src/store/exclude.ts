import { appendFile, mkdir, readFile, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { GitRepository } from "../core/git/git-repository.ts";

const entryLine = "/.hawat/";

// The git directory shared by every worktree of the repository.
export async function commonGitDirectory(repository: GitRepository): Promise<string> {
  const output = await repository.runOrThrow(["rev-parse", "--git-common-dir"]);
  return resolve(repository.rootDirectory, output.toString("utf8").trim());
}

const excludeFile = (gitDirectory: string) => join(gitDirectory, "info", "exclude");

const readIfPresent = (file: string) =>
  readFile(file, "utf8").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });

const entryPattern = /(^|\n)# hawat(?: \(([^)\n]*)\))?\n\/\.hawat\/(?:\n|$)/g;

const hasEntry = (text: string) => new RegExp(entryPattern.source).test(text);

// Hawat's entry is a comment and `/.hawat/`; the comment lists what Hawat had to create or fix so
// that `removeExcludeEntries` can undo it. Present already: nothing to do.
export async function ensureExcludeEntry(gitDirectory: string): Promise<void> {
  const file = excludeFile(gitDirectory);
  const existing = await readIfPresent(file);
  if (existing !== undefined && hasEntry(existing)) return;
  const notes: string[] = [];
  if (existing === undefined) {
    notes.push("created file");
    const infoFolder = join(gitDirectory, "info");
    if (
      !(await stat(infoFolder).then(
        () => true,
        () => false,
      ))
    )
      notes.push("created info folder");
    await mkdir(infoFolder, { recursive: true });
  } else if (existing !== "" && !existing.endsWith("\n")) {
    notes.push("added newline");
  }
  const comment = notes.length === 0 ? "# hawat" : `# hawat (${notes.join(", ")})`;
  const separator = notes.includes("added newline") ? "\n" : "";
  await appendFile(file, `${separator}${comment}\n${entryLine}\n`);
}

// Removes every Hawat entry and undoes what its comment lists: an entry that added a newline takes
// that newline with it unless the user's lines follow it, so concurrent entries leave the original
// bytes. Lines that are not Hawat's
// own, `/.hawat/` included, stay. Returns the number of entries removed.
export async function removeExcludeEntries(gitDirectory: string): Promise<number> {
  const file = excludeFile(gitDirectory);
  const existing = await readIfPresent(file);
  if (existing === undefined) return 0;
  let removed = 0;
  const notes = new Set<string>();
  const content = existing.replaceAll(
    entryPattern,
    (match, separator: string, list: string | undefined, offset: number) => {
      removed += 1;
      const entryNotes = list?.split(", ") ?? [];
      for (const note of entryNotes) notes.add(note);
      const after = existing.slice(offset + match.length);
      const lastOfFile = after === "" || after.startsWith("\n# hawat");
      return entryNotes.includes("added newline") && lastOfFile ? "" : separator;
    },
  );
  if (removed === 0) return 0;
  if (notes.has("created file") && content === "") {
    await rm(file);
    if (notes.has("created info folder")) await rmdir(join(gitDirectory, "info")).catch(() => {});
  } else {
    await writeFile(file, content);
  }
  return removed;
}
