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
  const reason = await skipReason(path, environment);
  if (reason !== undefined) {
    return `Not opening a browser here (${reason}). Open the file above.`;
  }
  const [opener, args] = openerFor(environment.platform, path);
  const problem = await environment.launch(opener, args);
  return problem === undefined
    ? undefined
    : `Couldn't open a browser (${opener} ${problem}). Open the file above.`;
}

const openerFor = (platform: NodeJS.Platform, path: string): [string, string[]] =>
  platform === "darwin"
    ? ["open", [path]]
    : platform === "win32"
      ? ["cmd", ["/c", "start", "", path]]
      : ["xdg-open", [path]];

// `cmd /c start` parses its arguments: `& | < > ^` run or redirect, `%name%` expands, even next to
// a quoted path. A repository under such a path isn't opened rather than risk running part of it.
const cmdSpecial = /[&|<>^%"]/;

async function skipReason(path: string, environment: OpenEnvironment): Promise<string | undefined> {
  const { environmentVariables: variables } = environment;
  if (environment.platform === "win32" && cmdSpecial.test(path))
    return "path has a character cmd.exe acts on";
  if (variables["SSH_CONNECTION"] || variables["SSH_TTY"]) return "SSH session";
  if (variables["CLAUDE_CODE_REMOTE"]) return "cloud session";
  if ((await environment.fileSystem.kindOf("/.dockerenv")).kind !== "missing") return "container";
  if (environment.platform === "linux" && !variables["DISPLAY"] && !variables["WAYLAND_DISPLAY"]) {
    return "no display";
  }
  return undefined;
}
