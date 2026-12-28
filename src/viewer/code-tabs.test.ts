import { expect, test } from "vitest";
import type { FileChange } from "../core/model/change-model.ts";
import { shownTab, tabAvailability, tabContent } from "./code-tabs.ts";
import type { Selected } from "./selection.ts";

const content = { text: "a\n", highlights: [] };
const file = (over: Partial<FileChange>, without?: "base" | "head"): Selected => {
  const selected: Selected = {
    kind: "file",
    file: {
      path: "a.ts",
      status: "changed",
      kind: "supported",
      notes: [],
      lines: { added: 1, removed: 0 },
      hunks: [],
      entities: [],
      consumers: [],
      base: content,
      head: content,
      ...over,
    },
  };
  if (without !== undefined && selected.kind === "file") delete selected.file[without];
  return selected;
};

test("a changed file opens all three tabs", () => {
  expect(tabAvailability(file({}))).toEqual({
    diff: undefined,
    base: undefined,
    head: undefined,
  });
});

test("a new file has no base, a removed file no head", () => {
  const isNew = tabAvailability(file({ status: "new" }, "base"));
  expect(isNew.base).toBe("Not in the base");
  const removed = tabAvailability(file({ status: "removed" }, "head"));
  expect(removed.head).toBe("Not in the head");
  expect(shownTab(file({ status: "removed" }, "head"), "head")).toBe("diff");
});

test("a lockfile and a binary file open nothing", () => {
  for (const kind of ["lockfile", "binary"] as const) {
    const selected = file({ kind });
    expect(shownTab(selected, "diff")).toBeUndefined();
    expect(tabAvailability(selected).head).toBe("Content not included in the review");
  }
});

test("a neighbour opens only its head content", () => {
  const neighbour: Selected = {
    kind: "neighbour",
    neighbour: { path: "n.ts", kind: "supported", head: content },
  };
  expect(tabAvailability(neighbour)).toEqual({
    diff: "Unchanged in this change",
    base: "Unchanged in this change",
    head: undefined,
  });
  expect(shownTab(neighbour, "diff")).toBe("head");
  expect(tabContent(neighbour, "head")).toBe(content);
  expect(tabContent(neighbour, "base")).toBeUndefined();
});

test("a neighbour without content opens nothing", () => {
  const neighbour: Selected = {
    kind: "neighbour",
    neighbour: { path: "n.lock", kind: "lockfile" },
  };
  expect(shownTab(neighbour, "head")).toBeUndefined();
});
