import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export type FixtureCommit = {
  branch?: string;
  // Where a new branch starts: a branch or commit, or null for a branch without history.
  from?: string | null;
  files: Record<string, string | Buffer | null>;
  // Paths made executable (mode 100755) in this commit.
  executable?: readonly string[];
  // Symlinks to create: path to link target.
  symlinks?: Record<string, string>;
};

// Without the GIT_ variables a surrounding git process (a hook, rebase -x) sets, fixture
// commands can't reach the outer repository.
const inheritedEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

const fixedGitEnvironment = {
  ...inheritedEnvironment,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Fixture",
  GIT_AUTHOR_EMAIL: "fixture@example.com",
  GIT_AUTHOR_DATE: "2026-01-01T00:00:00Z",
  GIT_COMMITTER_NAME: "Fixture",
  GIT_COMMITTER_EMAIL: "fixture@example.com",
  GIT_COMMITTER_DATE: "2026-01-01T00:00:00Z",
};

const createdDirectories: string[] = [];

export function git(directory: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd: directory, env: fixedGitEnvironment, encoding: "utf8" });
}

export function createTemporaryDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "hawat-fixture-"));
  createdDirectories.push(directory);
  return directory;
}

export function removeTemporaryDirectories(): void {
  for (const directory of createdDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function buildFixtureRepository(commits: readonly FixtureCommit[]): string {
  const directory = createTemporaryDirectory();
  const initialBranch = commits[0]?.branch ?? "master";
  git(directory, "init", "--quiet", `--initial-branch=${initialBranch}`);
  const branches = new Set<string>([initialBranch]);

  for (const [index, commit] of commits.entries()) {
    const branch = commit.branch ?? initialBranch;
    if (branches.has(branch)) {
      if (commit.from !== undefined) throw new Error(`Branch ${branch} exists; "from" can't apply`);
      if (index > 0) git(directory, "checkout", "--quiet", branch);
    } else if (commit.from === null) {
      git(directory, "checkout", "--quiet", "--orphan", branch);
      git(directory, "rm", "-r", "--quiet", "--cached", "--ignore-unmatch", ".");
      git(directory, "clean", "-fdq");
    } else {
      git(directory, "checkout", "--quiet", "-b", branch, commit.from ?? "HEAD");
    }
    branches.add(branch);

    for (const [path, content] of Object.entries(commit.files)) {
      const filePath = join(directory, path);
      if (content === null) {
        rmSync(filePath);
      } else {
        mkdirSync(dirname(filePath), { recursive: true });
        writeFileSync(filePath, content);
      }
    }
    for (const [path, target] of Object.entries(commit.symlinks ?? {})) {
      symlinkSync(target, join(directory, path));
    }
    for (const path of commit.executable ?? []) chmodSync(join(directory, path), 0o755);
    git(directory, "add", "--all");
    git(directory, "commit", "--quiet", "--allow-empty", "-m", `Commit ${index + 1}`);
  }
  return directory;
}

// A bare copy of the repository, registered as its "origin" remote.
export function addBareOrigin(directory: string): string {
  const origin = createTemporaryDirectory();
  git(origin, "clone", "--quiet", "--bare", directory, ".");
  git(origin, "config", "uploadpack.allowReachableSHA1InWant", "true");
  git(directory, "remote", "add", "origin", origin);
  git(directory, "fetch", "--quiet", "origin");
  return origin;
}

// A clone of a repository with "master" and "feature", made over file:// so it holds only
// master's commits; "feature" stays on the bare origin.
export function cloneWithoutFeatureBranch() {
  const work = buildFixtureRepository([
    { files: { "a.ts": "a" } },
    { branch: "feature", from: "master", files: { "b.ts": "b" } },
  ]);
  const origin = addBareOrigin(work);
  const clone = createTemporaryDirectory();
  git(clone, "clone", "--quiet", "--single-branch", "--branch", "master", `file://${origin}`, ".");
  const sha = (branch: string) => git(work, "rev-parse", branch).trim();
  return { clone, origin, base: sha("master"), head: sha("feature") };
}
