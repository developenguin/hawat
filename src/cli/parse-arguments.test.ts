import { describe, expect, test } from "vitest";
import { parseArguments } from "./parse-arguments.ts";

describe("parseArguments", () => {
  test.each([
    [[], { kind: "review", target: undefined, openBrowser: true }],
    [["42", "--no-open"], { kind: "review", target: "42", openBrowser: false }],
    [["clean"], { kind: "clean" }],
    [["42", "--help"], { kind: "help" }],
    [["--version"], { kind: "version" }],
  ])("%j", (argumentList, expected) => {
    expect(parseArguments(argumentList)).toEqual(expected);
  });

  test.each([
    ["Unknown option", ["--force"], "Unknown option --force. Run hawat --help for usage."],
    ["Too many arguments", ["42", "43"], "Too many arguments. Run hawat --help for usage."],
    [
      "clean with a target",
      ["clean", "42"],
      "hawat clean takes no target. Run hawat --help for usage.",
    ],
  ])("%s", (_situation, argumentList, message) => {
    expect(() => parseArguments(argumentList)).toThrow(message);
  });
});
