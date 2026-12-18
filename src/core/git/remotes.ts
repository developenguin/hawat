import type { GitRepository } from "./git-repository.ts";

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

export async function defaultRemote(repository: GitRepository): Promise<string | undefined> {
  const names = await remoteNames(repository);
  const upstream = await upstreamRemote(repository);
  if (upstream !== undefined && names.includes(upstream)) return upstream;
  return names.includes("origin") ? "origin" : undefined;
}
