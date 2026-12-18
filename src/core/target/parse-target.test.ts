import { describe, expect, test } from "vitest";
import { parseTarget } from "./parse-target.ts";

describe("parseTarget", () => {
  test.each([
    [undefined, { kind: "current-work" }],
    ["42", { kind: "pull-request", number: 42 }],
    ["#42", { kind: "pull-request", number: 42 }],
    [
      "a1b2c3d..e4f5a6b",
      { kind: "range", left: "a1b2c3d", right: "e4f5a6b", fromMergeBase: false },
    ],
    ["master...feature", { kind: "range", left: "master", right: "feature", fromMergeBase: true }],
    ["v1..", { kind: "range", left: "v1", right: "HEAD", fromMergeBase: false }],
    ["..feature", { kind: "range", left: "HEAD", right: "feature", fromMergeBase: false }],
  ])("%s", (text, expected) => {
    expect(parseTarget(text)).toEqual(expected);
  });

  test.each([
    "https://github.com/owner/repo/pull/42",
    "http://www.github.com/owner/repo/pull/42/",
    "https://GitHub.com/owner/repo/pull/42/files",
    "https://github.com/owner/repo/pull/42?diff=split#top",
  ])("PR URL %s", (url) => {
    expect(parseTarget(url)).toEqual({ kind: "pull-request", number: 42, url });
  });

  test.each([
    "banana",
    "0",
    "#",
    "https://gitlab.com/owner/repo/pull/42",
    "https://github.com/owner/repo/issues/42",
    "a..b..c",
    "#1234567890",
    "a..b...c",
    "a....b",
  ])("Invalid target text: %s", (text) => {
    expect(() => parseTarget(text)).toThrow(`"${text}" isn't a PR number`);
  });
});
