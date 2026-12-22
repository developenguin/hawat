import { expect, test } from "vitest";
import type { FileChange } from "../core/model/change-model.ts";
import { formatHash, initialView, parseHash, select, setMapState } from "./view-state.ts";

const file = (path: string, status: FileChange["status"]): FileChange => ({
  path,
  status,
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [],
});
const model = {
  files: [
    file("src/gone.ts", "removed"),
    file("src/made.ts", "new"),
    file("src/both.ts", "changed"),
  ],
  contracts: [],
  neighbours: [{ path: "src/near.ts", kind: "supported" as const }],
};

test("the hash holds the selection and the map state, each value encoded", () => {
  const view = { selected: "src/both.ts", map: "base" as const };
  expect(formatHash(view)).toBe("#sel=src%2Fboth.ts&state=base");
  expect(parseHash(model, formatHash(view))).toEqual(view);
  expect(formatHash(initialView)).toBe("");
});

test("an unknown id or state in the hash is ignored", () => {
  expect(parseHash(model, "#sel=nope&state=sideways")).toEqual(initialView);
  expect(parseHash(model, "#state=base")).toEqual({ selected: undefined, map: "base" });
});

test("selecting a removed file while on head shows base, a new file while on base shows head", () => {
  expect(select(model, initialView, "src/gone.ts")).toEqual({
    selected: "src/gone.ts",
    map: "base",
  });
  expect(select(model, { selected: undefined, map: "base" }, "src/made.ts")).toEqual({
    selected: "src/made.ts",
    map: "head",
  });
  expect(select(model, { selected: undefined, map: "base" }, "src/both.ts").map).toBe("base");
  expect(select(model, { selected: undefined, map: "base" }, "src/near.ts").map).toBe("base");
});

test("selecting an unknown id changes nothing", () => {
  expect(select(model, initialView, "nope")).toBe(initialView);
});

test("switching the map state keeps a selection that exists there and drops one that doesn't", () => {
  const onBoth = { selected: "src/both.ts", map: "head" as const };
  expect(setMapState(model, onBoth, "base")).toEqual({ selected: "src/both.ts", map: "base" });
  const onNew = { selected: "src/made.ts", map: "head" as const };
  expect(setMapState(model, onNew, "base")).toEqual({ selected: undefined, map: "base" });
});
