import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { ensureExcludeEntry, removeExcludeEntries } from "./exclude.ts";

const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function gitDirectory(exclude: string | undefined, info = true) {
  const directory = mkdtempSync(join(tmpdir(), "hawat-exclude-"));
  folders.push(directory);
  if (info) mkdirSync(join(directory, "info"));
  if (exclude !== undefined) writeFileSync(join(directory, "info", "exclude"), exclude);
  return directory;
}
const read = (directory: string) => readFileSync(join(directory, "info", "exclude"), "utf8");

describe("the exclude entry", () => {
  test("is a comment and the pattern, added once", async () => {
    const directory = gitDirectory("# mine\n*.log\n");
    await ensureExcludeEntry(directory);
    await ensureExcludeEntry(directory);
    expect(read(directory)).toBe("# mine\n*.log\n# hawat\n/.hawat/\n");
  });

  test("notes the newline it adds to a file that lacked one", async () => {
    const directory = gitDirectory("*.log");
    await ensureExcludeEntry(directory);
    expect(read(directory)).toBe("*.log\n# hawat (added newline)\n/.hawat/\n");
  });

  test("notes the file and the info folder it creates", async () => {
    const directory = gitDirectory(undefined, false);
    await ensureExcludeEntry(directory);
    expect(read(directory)).toBe("# hawat (created file, created info folder)\n/.hawat/\n");
  });

  test.each([
    ["an existing file", "# mine\n*.log\n"],
    ["a file without a trailing newline", "*.log"],
    ["an empty file", ""],
    ["a user's own /.hawat/ line", "/.hawat/\n"],
  ])("removal restores %s byte for byte", async (_name, original) => {
    const directory = gitDirectory(original);
    await ensureExcludeEntry(directory);
    expect(await removeExcludeEntries(directory)).toBe(1);
    expect(read(directory)).toBe(original);
  });

  test("removal deletes what Hawat created", async () => {
    const withoutFile = gitDirectory(undefined);
    await ensureExcludeEntry(withoutFile);
    expect(await removeExcludeEntries(withoutFile)).toBe(1);
    expect(existsSync(join(withoutFile, "info", "exclude"))).toBe(false);
    expect(existsSync(join(withoutFile, "info"))).toBe(true);

    const withoutInfo = gitDirectory(undefined, false);
    await ensureExcludeEntry(withoutInfo);
    await removeExcludeEntries(withoutInfo);
    expect(existsSync(join(withoutInfo, "info"))).toBe(false);
  });

  test("a created file the user added lines to stays", async () => {
    const directory = gitDirectory(undefined);
    await ensureExcludeEntry(directory);
    writeFileSync(join(directory, "info", "exclude"), `${read(directory)}*.log\n`);
    await removeExcludeEntries(directory);
    expect(read(directory)).toBe("*.log\n");
  });

  test("duplicates from concurrent runs are all removed; nothing to remove gives zero", async () => {
    const directory = gitDirectory("# hawat\n/.hawat/\n*.log\n# hawat (added newline)\n/.hawat/\n");
    expect(await removeExcludeEntries(directory)).toBe(2);
    expect(read(directory)).toBe("*.log");
    expect(await removeExcludeEntries(directory)).toBe(0);
    expect(await removeExcludeEntries(gitDirectory(undefined, false))).toBe(0);
  });

  test("entries written by concurrent runs on a file without a trailing newline leave its bytes", async () => {
    const original = "*.log";
    const doubled = gitDirectory(
      `${original}\n# hawat (added newline)\n/.hawat/\n\n# hawat (added newline)\n/.hawat/\n`,
    );
    expect(await removeExcludeEntries(doubled)).toBe(2);
    expect(read(doubled)).toBe(original);

    const racing = gitDirectory(original);
    await Promise.all([ensureExcludeEntry(racing), ensureExcludeEntry(racing)]);
    await removeExcludeEntries(racing);
    expect(read(racing)).toBe(original);
  });

  test("lines the user added after an entry that added a newline keep their separator", async () => {
    const directory = gitDirectory("*.log");
    await ensureExcludeEntry(directory);
    writeFileSync(join(directory, "info", "exclude"), `${read(directory)}foo\n`);
    await removeExcludeEntries(directory);
    expect(read(directory)).toBe("*.log\nfoo\n");
  });
});
