import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { ciede2000, contrast, type Deficiency, lab, simulatedLab } from "./colour.ts";

const css = readFileSync(new URL("../../src/viewer/palette.css", import.meta.url), "utf8");
const darkStart = css.indexOf("@media");
const read = (block: string): Record<string, string> =>
  Object.fromEntries(
    [...block.matchAll(/--([a-z-]+):\s*(#[0-9a-f]{6});/g)].map(([, name, value]) => [
      name ?? "",
      value ?? "",
    ]),
  );
const modes = { light: read(css.slice(0, darkStart)), dark: read(css.slice(darkStart)) };

const statuses = ["breaking", "new", "changed"] as const;
const syntax = ["keyword", "string", "comment", "type", "function", "number", "punctuation"];
const deficiencies: Deficiency[] = ["protanopia", "deuteranopia", "tritanopia"];
const lightness = (hex: string) => lab(hex)[0];
const pairs = <T>(items: readonly T[]) =>
  items.flatMap((first, index) => items.slice(index + 1).map((second) => [first, second] as const));

// The names of the checks that fall short, so a failure says which colours.
const shortfalls = <T>(checks: readonly T[], measure: (check: T) => number, minimum: number) =>
  checks.filter((check) => measure(check) < minimum).map(String);

type Get = (name: string) => string;
const contrastOf = (get: Get) => (check: string) => {
  const [name = "", background = ""] = check.split(" on ");
  return contrast(get(name), background);
};
const lightnessGap = (get: Get) => (pair: string) => {
  const [first = "", second = ""] = pair.split(",").map(get);
  return Math.abs(lightness(first) - lightness(second));
};
const difference = (get: Get, kind: Deficiency) => (pair: string) => {
  const [first = "", second = ""] = pair.split(",").map(get);
  return ciede2000(simulatedLab(first, kind), simulatedLab(second, kind));
};

test("the colour maths matches published values", () => {
  expect(ciede2000([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 4);
  expect(ciede2000([50, 2.5, 0], [73, 25, -18])).toBeCloseTo(27.1492, 4);
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
  expect(lightness("#ffffff")).toBeCloseTo(100, 3);
});

describe.each(Object.entries(modes))("%s palette", (_mode, colours) => {
  const get = (name: string) => colours[name] ?? "";
  // The last is the picked row.
  const backgrounds = [get("background"), get("pane"), get("accent-soft")];
  const tints = [get("added-tint"), get("removed-tint"), get("marked-band")];
  const statusPairs = pairs(statuses).map(([first, second]) => `${first},${second}`);

  test("every colour of interface-viewer.md is present", () => {
    const names = [
      "background",
      "pane",
      "text",
      "text-secondary",
      "separator",
      "faint",
      "added-tint",
      "removed-tint",
      "marked-band",
      ...statuses,
      ...syntax.map((category) => `syntax-${category}`),
    ];
    expect(names.filter((name) => !/^#[0-9a-f]{6}$/.test(get(name)))).toEqual([]);
  });

  test("text reads at 4.5:1 on both backgrounds, both diff tints and the marked-line band", () => {
    const checks = ["text", "text-secondary"].flatMap((name) =>
      [...backgrounds, ...tints].map((background) => `${name} on ${background}`),
    );
    expect(shortfalls(checks, contrastOf(get), 4.5)).toEqual([]);
  });

  test("syntax colours read at 4.5:1 on the code background, both diff tints and the marked-line band", () => {
    const checks = syntax.flatMap((category) =>
      [get("background"), get("pane"), ...tints].map(
        (background) => `syntax-${category} on ${background}`,
      ),
    );
    expect(shortfalls(checks, contrastOf(get), 4.5)).toEqual([]);
  });

  test("breaking, new and changed read at 3:1 on both backgrounds", () => {
    const checks = statuses.flatMap((status) =>
      backgrounds.map((background) => `${status} on ${background}`),
    );
    expect(shortfalls(checks, contrastOf(get), 3)).toEqual([]);
  });

  test("faint grey is 20 L* from breaking, new and changed", () => {
    expect(
      shortfalls(
        statuses,
        (status) => Math.abs(lightness(get(status)) - lightness(get("faint"))),
        20,
      ),
    ).toEqual([]);
  });

  test("breaking, new and changed differ pairwise by 20 L*", () => {
    expect(shortfalls(statusPairs, lightnessGap(get), 20)).toEqual([]);
  });

  test.each(deficiencies)("breaking, new and changed differ pairwise by ΔE 20 under %s", (kind) => {
    expect(shortfalls(statusPairs, difference(get, kind), 20)).toEqual([]);
  });
});
