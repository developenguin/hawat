import type { GitRepository } from "./git-repository.ts";

// Reduces https://, ssh:// and scp-like (user@host:path) URLs to "host/owner/repo", lowercase,
// without credentials, port or a trailing ".git".
export function normaliseRemoteUrl(url: string): string | undefined {
  const scpLike = /^(?:[^@/]+@)?([^:/]+):(?!\/\/)(.+)$/.exec(url);
  let host: string;
  let path: string;
  if (scpLike?.[1] && scpLike[2]) {
    [host, path] = [scpLike[1], scpLike[2]];
  } else {
    try {
      const parsed = new URL(url);
      [host, path] = [parsed.hostname, parsed.pathname];
    } catch {
      return undefined;
    }
  }
  const trimmedPath = path.replace(/^\/+|\/+$/g, "").replace(/\.git$/i, "");
  return `${host}/${trimmedPath}`.toLowerCase();
}

async function gitOutput(repository: GitRepository, args: string[]): Promise<string> {
  const result = await repository.run(args);
  return result.exitCode === 0 ? result.stdout.toString("utf8").trim() : "";
}

async function remoteNames(repository: GitRepository): Promise<string[]> {
  return (await gitOutput(repository, ["remote"])).split("\n").filter(Boolean).toSorted();
}

async function upstreamRemote(repository: GitRepository): Promise<string | undefined> {
  const branch = await gitOutput(repository, ["symbolic-ref", "--quiet", "--short", "HEAD"]);
  if (branch === "") return undefined;
  const remote = await gitOutput(repository, ["config", "--get", `branch.${branch}.remote`]);
  return remote === "" || remote === "." ? undefined : remote;
}

// The current branch's upstream remote, else "origin", else the first remote by name.
async function preferredRemote(
  repository: GitRepository,
  candidates: readonly string[],
): Promise<string | undefined> {
  const upstream = await upstreamRemote(repository);
  if (upstream !== undefined && candidates.includes(upstream)) return upstream;
  return candidates.includes("origin") ? "origin" : candidates[0];
}

export async function defaultRemote(repository: GitRepository): Promise<string | undefined> {
  const names = await remoteNames(repository);
  const upstream = await upstreamRemote(repository);
  if (upstream !== undefined && names.includes(upstream)) return upstream;
  return names.includes("origin") ? "origin" : undefined;
}

export async function remoteFor(
  repository: GitRepository,
  hostOwnerRepository: string,
): Promise<string | undefined> {
  const names = await remoteNames(repository);
  // Both the configured URL and the one url.<base>.insteadOf rewrites it to may name the repository.
  const urls = await Promise.all(
    names.map(async (name) => [
      await gitOutput(repository, ["config", "--get", `remote.${name}.url`]),
      await gitOutput(repository, ["remote", "get-url", name]),
    ]),
  );
  const wanted = hostOwnerRepository.toLowerCase();
  const matching = names.filter((_name, index) =>
    (urls[index] ?? []).some((url) => normaliseRemoteUrl(url) === wanted),
  );
  return preferredRemote(repository, matching);
}
