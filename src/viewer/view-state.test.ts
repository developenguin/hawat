import { expect, test } from "vitest";
import type { FileChange } from "../core/model/change-model.ts";
import { formatHash, initialView, parseHash, select, setCode, setMapState } from "./view-state.ts";

const file = (path: string, status: FileChange["status"]): FileChange => ({
  path,
  status,
  kind: "supported",
  notes: [],
  lines: { added: 0, removed: 0 },
  hunks: [],
  entities: [],
  consumers: [],
});
const model = {
  files: [
    file("src/gone.ts", "removed"),
    file("src/made.ts", "new"),
    file("src/both.ts", "changed"),
  ],
  contracts: [],
  neighbours: [
    { path: "src/near.ts", kind: "supported" as const },
    { path: "src/before-only.ts", kind: "supported" as const },
  ],
  graph: {
    base: [
      { from: "src/both.ts", to: "src/near.ts" },
      { from: "src/both.ts", to: "src/before-only.ts" },
    ],
    head: [{ from: "src/both.ts", to: "src/near.ts" }],
  },
};

test("the hash holds the selection and the map state, each value encoded", () => {
  const view = {
    selected: "src/both.ts",
    screen: "review" as const,
    unchanged: true,
    map: "base" as const,
    tab: "base" as const,
    consumer: undefined,
  };
  expect(formatHash(view)).toBe("#sel=src%2Fboth.ts&state=base&code=base");
  expect(parseHash(model, formatHash(view))).toEqual(view);
  expect(formatHash(initialView)).toBe("");
  expect(formatHash({ ...initialView, map: "base" })).toBe("#state=base");
});

test("a link to something that only exists at base opens at base", () => {
  expect(parseHash(model, "#sel=src%2Fgone.ts&state=head")).toEqual({
    selected: "src/gone.ts",
    screen: "review",
    unchanged: true,
    map: "base",
    tab: undefined,
    consumer: undefined,
  });
  expect(parseHash(model, "#sel=src%2Fmade.ts")).toEqual({
    selected: "src/made.ts",
    screen: "review",
    unchanged: true,
    map: "head",
    tab: undefined,
    consumer: undefined,
  });
});

test("an unknown id or state in the hash is ignored", () => {
  expect(parseHash(model, "#sel=nope&state=sideways")).toEqual(initialView);
  expect(parseHash(model, "#state=base")).toEqual({ ...initialView, map: "base" });
  expect(parseHash(model, "#sel=src%2Fboth.ts&code=head").tab).toBe("head");
  expect(parseHash(model, "#sel=src%2Fboth.ts&code=nope").tab).toBeUndefined();
});

test("selecting a removed file while on head shows base, a new file while on base shows head", () => {
  expect(select(model, initialView, "src/gone.ts")).toEqual({
    selected: "src/gone.ts",
    screen: "review",
    unchanged: true,
    map: "base",
    tab: undefined,
    consumer: undefined,
  });
  expect(select(model, { ...initialView, map: "base" }, "src/made.ts")).toEqual({
    selected: "src/made.ts",
    screen: "review",
    unchanged: true,
    map: "head",
    tab: undefined,
    consumer: undefined,
  });
  expect(select(model, { ...initialView, map: "base" }, "src/both.ts").map).toBe("base");
  expect(select(model, { ...initialView, map: "head" }, "src/near.ts").map).toBe("head");
});

test("a neighbour is kept only in the states where it has a connection", () => {
  const view = { ...initialView, selected: "src/before-only.ts", map: "base" as const };
  expect(setMapState(model, view, "head")).toEqual({ ...initialView, map: "head" });
  expect(select(model, initialView, "src/before-only.ts").map).toBe("base");
  expect(setMapState(model, { ...initialView, selected: "src/near.ts" }, "base").selected).toBe(
    "src/near.ts",
  );
});

test("selecting an unknown id changes nothing", () => {
  expect(select(model, initialView, "nope")).toBe(initialView);
});

test("switching the map state keeps a selection that exists there and drops one that doesn't", () => {
  const onBoth = { ...initialView, selected: "src/both.ts", tab: "head" as const };
  expect(setMapState(model, onBoth, "base")).toEqual({ ...onBoth, map: "base" });
  const onNew = { ...initialView, selected: "src/made.ts" };
  expect(setMapState(model, onNew, "base")).toEqual({ ...initialView, map: "base" });
});

test.each([
  ["removed", "head", "base"],
  ["added", "base", "head"],
] as const)(
  "a %s contract of a file in both states shows the state that has it",
  (status, from, to) => {
    const contract = {
      id: "src/both.ts#contract:css-class:row",
      path: "src/both.ts",
      kind: "css-class" as const,
      name: "row",
      status,
      breaking: status === "removed",
      breakingReasons: [],
    };
    const shown = select(
      { ...model, contracts: [contract] },
      { ...initialView, map: from },
      contract.id,
    );
    expect(shown.map).toBe(to);
  },
);

test("the full map is kept in the link, with or without a selection", () => {
  expect(formatHash({ ...initialView, screen: "map" })).toBe("#view=map");
  expect(parseHash(model, "#view=map")).toEqual({ ...initialView, screen: "map" });
  expect(parseHash(model, "#sel=src%2Fboth.ts&view=map").screen).toBe("map");
  expect(parseHash(model, "#view=nope").screen).toBe("review");
});

test("without a selection the first breaking contract is picked, and not written to the link", () => {
  const breaking = {
    id: "src/both.ts#contract:function:f",
    path: "src/both.ts",
    kind: "function" as const,
    name: "f",
    status: "changed" as const,
    breaking: true,
    breakingReasons: [],
  };
  const view = parseHash({ ...model, contracts: [breaking] }, "#sel=nope");
  expect(view).toEqual({ ...initialView, selected: breaking.id, byDefault: true });
  expect(formatHash(view)).toBe("");
});

test("a consumer is kept in the link only with its code, and only if the review has it", () => {
  const hash = "#sel=src%2Fboth.ts&state=head&code=head&consumer=src%2Fnear.ts";
  expect(formatHash(parseHash(model, hash))).toBe(hash);
  expect(parseHash(model, "#sel=src%2Fboth.ts&consumer=src%2Fnear.ts").consumer).toBeUndefined();
  expect(parseHash(model, "#sel=src%2Fboth.ts&code=head&consumer=nope").consumer).toBeUndefined();
});

test("opening code on the picked selection writes both to the link", () => {
  const picked = { ...initialView, selected: "src/both.ts", byDefault: true as const };
  expect(formatHash(setCode(picked, { tab: "base", consumer: undefined }))).toBe(
    "#sel=src%2Fboth.ts&state=head&code=base",
  );
});

test("hiding unchanged files is kept in the link, also through a selection", () => {
  const view = parseHash(model, "#view=map&unchanged=hidden");
  expect(view.unchanged).toBe(false);
  expect(formatHash(view)).toBe("#view=map&unchanged=hidden");
  expect(select(model, view, "src/both.ts").unchanged).toBe(false);
});
