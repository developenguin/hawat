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
  hawat [target] [--no-open]   Write a review and open it in a browser
  hawat clean                  Remove review files and fetched refs
  hawat --help                 Show this help
  hawat --version              Show Hawat's version

Targets:
  (none)                       Your current work against the base branch
  42 or #42                    PR 42 of this repository
  <PR URL>                     A github.com PR of a repository a remote points to
  <rev>..<rev>                 Two revisions; a missing side is HEAD
  <rev>...<rev>                The merge-base of both against the right side

--no-open                      Write the review without opening a browser

Exit codes:
  0  review written, or clean finished
  1  a problem you can fix (see the message)
  2  invalid arguments
  3  internal error
`;
