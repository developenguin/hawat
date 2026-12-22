import { problems } from "../core/problems.ts";

export type CliCommand =
  | { kind: "help" }
  | { kind: "version" }
  | { kind: "clean" }
  | { kind: "review"; target: string | undefined; openBrowser: boolean };

export function parseArguments(argumentList: readonly string[]): CliCommand {
  if (argumentList.includes("--help")) return { kind: "help" };
  if (argumentList.includes("--version")) return { kind: "version" };

  const options = argumentList.filter((argument) => argument.startsWith("-"));
  const positionals = argumentList.filter((argument) => !argument.startsWith("-"));
  const unknownOption = options.find((option) => option !== "--no-open");
  if (unknownOption !== undefined)
    throw problems.invalidArguments(`Unknown option ${unknownOption}`);

  if (positionals[0] === "clean") {
    if (positionals.length > 1) throw problems.invalidArguments("hawat clean takes no target");
    return { kind: "clean" };
  }
  if (positionals.length > 1) throw problems.invalidArguments("Too many arguments");
  return { kind: "review", target: positionals[0], openBrowser: !options.includes("--no-open") };
}

export const helpText = `Usage:
  hawat [target] [--no-open]   Make a review and open it in your browser
  hawat clean                  Remove the reviews and downloaded PR copies Hawat made
  hawat --help                 Show this help
  hawat --version              Show Hawat's version

Targets (what to review):
  (none)                       Your current work, compared with the branch it will merge into
  42 or #42                    Pull request 42 of this repository
  <PR URL>                     A github.com pull request of a repository one of your remotes points to
  <a>..<b>                     The changes from a to b (branch, tag or commit); a missing side means HEAD
  <a>...<b>                    The changes on b since it split off from a

--no-open                      Make the review without opening a browser

Exit codes:
  0  the review was made, or the cleanup finished
  1  a problem you can fix (read the message)
  2  the command was typed wrongly
  3  internal error
`;
