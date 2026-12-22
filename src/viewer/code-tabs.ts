import type { FileContent } from "../core/model/change-model.ts";
import type { Selected } from "./selection.ts";

export type CodeTab = "diff" | "base" | "head";
export const codeTabs: readonly CodeTab[] = ["diff", "base", "head"];

export function isCodeTab(value: string | null): value is CodeTab {
  return value === "diff" || value === "base" || value === "head";
}

const noContent = "Content not included in the review";

// Per tab: undefined when it can be opened, else why it can't.
export function tabAvailability(selected: Selected): Record<CodeTab, string | undefined> {
  if (selected.kind === "neighbour") {
    const unchanged = "Unchanged in this change";
    const head = selected.neighbour.head === undefined ? noContent : undefined;
    return { diff: unchanged, base: unchanged, head };
  }
  const { file } = selected;
  if (file.kind === "lockfile" || file.kind === "binary") {
    return { diff: noContent, base: noContent, head: noContent };
  }
  return {
    diff: undefined,
    base: file.base === undefined ? "Not in the base" : undefined,
    head: file.head === undefined ? "Not in the head" : undefined,
  };
}

// The tab that is shown: the one asked for, or the first that can be opened.
export function shownTab(selected: Selected, asked: CodeTab): CodeTab | undefined {
  const availability = tabAvailability(selected);
  return [asked, "diff", "head", "base"].find(
    (tab): tab is CodeTab => isCodeTab(tab) && availability[tab] === undefined,
  );
}

// What a Base or Head tab shows in full.
export function tabContent(selected: Selected, tab: "base" | "head"): FileContent | undefined {
  if (selected.kind === "neighbour") return tab === "head" ? selected.neighbour.head : undefined;
  return tab === "base" ? selected.file.base : selected.file.head;
}
