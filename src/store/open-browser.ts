import type { FileSystem } from "../core/file-system.ts";
import type { Launch } from "./launch.ts";

export type OpenEnvironment = {
  environmentVariables: Readonly<Record<string, string | undefined>>;
  platform: NodeJS.Platform;
  fileSystem: FileSystem;
  launch: Launch;
};

// The message for stderr when no browser was opened, or undefined when one was.
export async function openInBrowser(
  path: string,
  environment: OpenEnvironment,
): Promise<string | undefined> {
  const reason = await skipReason(environment);
  if (reason !== undefined) {
    return `Not opening a browser here (${reason}). Open the file above.`;
  }
  const [command, ...args] =
    environment.platform === "darwin"
      ? ["open", path]
      : environment.platform === "win32"
        ? ["cmd", "/c", "start", "", path]
        : ["xdg-open", path];
  const opener = command ?? "open";
  const problem = await environment.launch(opener, args);
  return problem === undefined
    ? undefined
    : `Couldn't open a browser (${opener} ${problem}). Open the file above.`;
}

async function skipReason(environment: OpenEnvironment): Promise<string | undefined> {
  const { environmentVariables: variables } = environment;
  if (variables["SSH_CONNECTION"] || variables["SSH_TTY"]) return "SSH session";
  if (variables["CLAUDE_CODE_REMOTE"]) return "cloud session";
  if ((await environment.fileSystem.kindOf("/.dockerenv")).kind !== "missing") return "container";
  if (environment.platform === "linux" && !variables["DISPLAY"] && !variables["WAYLAND_DISPLAY"]) {
    return "no display";
  }
  return undefined;
}
