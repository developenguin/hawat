import { problems } from "../problems.ts";

export type Target =
  | { kind: "current-work" }
  | { kind: "pull-request"; number: number; url?: string }
  | { kind: "range"; left: string; right: string; fromMergeBase: boolean };

const pullRequestNumberPattern = /^#?([1-9]\d{0,8})$/;
const pullRequestUrlPattern =
  /^https?:\/\/(?:www\.)?github\.com\/[^/?#]+\/[^/?#]+\/pull\/([1-9]\d{0,8})(?:[/?#].*)?$/i;

export function parseTarget(text: string | undefined): Target {
  if (text === undefined) return { kind: "current-work" };

  const numberMatch = pullRequestNumberPattern.exec(text);
  if (numberMatch?.[1]) return { kind: "pull-request", number: Number(numberMatch[1]) };

  const urlMatch = pullRequestUrlPattern.exec(text);
  if (urlMatch?.[1]) return { kind: "pull-request", number: Number(urlMatch[1]), url: text };

  const separator = text.includes("...") ? "..." : "..";
  const separatorIndex = text.indexOf(separator);
  if (separatorIndex === -1 || text.includes("://")) throw problems.invalidTarget(text);

  const left = text.slice(0, separatorIndex);
  const right = text.slice(separatorIndex + separator.length);
  const malformed = left.includes("..") || right.includes("..") || right.startsWith(".");
  if (malformed) throw problems.invalidTarget(text);
  return {
    kind: "range",
    left: left === "" ? "HEAD" : left,
    right: right === "" ? "HEAD" : right,
    fromMergeBase: separator === "...",
  };
}
