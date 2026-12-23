import { expect, type Page, test } from "@playwright/test";
import { reviewUrl } from "./reviews.ts";

const codePane = (page: Page) => page.getByRole("region", { name: "Code", exact: true });
const node = (page: Page, path: string) => page.locator(`g.map-node[aria-label^="${path}"]`);
const mapState = (page: Page, name: string) =>
  page.getByRole("group", { name: "State" }).getByRole("button", { name });
const list = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("selecting a file on the map shows its diff, marks the node and is kept in the link", async ({
  page,
}) => {
  await page.goto(reviewUrl("map"));
  await node(page, "src/cart.ts,").locator(".map-node-header").click();
  await expect(node(page, "src/cart.ts,").locator(".map-selected")).toHaveCount(1);
  await expect(codePane(page).locator(".diff-added")).toContainText("export const cart = 2;");
  expect(new URL(page.url()).hash).toBe("#sel=src%2Fcart.ts&state=head&tab=diff");
});

test("selecting a contract marks its file and its entity on the map", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await list(page, "CartRow").click();
  const file = node(page, "src/cart.tsx,");
  await expect(file.locator(".map-selected")).toHaveCount(2);
  const row = file.locator('[aria-label="CartRow, Changed"]');
  await expect(row).toHaveAttribute("aria-current", "true");
  await expect(row.locator(".map-selected")).toHaveCount(1);
});

test("selecting an entity on the map shows the diff of that entity only", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await node(page, "src/cart.tsx,").locator('[aria-label="CartRow, Changed"]').click();
  const pane = codePane(page);
  await expect(pane.getByText("component · Changed")).toBeVisible();
  await expect(pane.getByText("Only changes to the entity itself are shown")).toBeVisible();
  await expect(pane.locator(".diff-code", { hasText: "export const total = 1" })).toHaveCount(0);
  await expect(pane.locator(".diff-added .diff-code").first()).toContainText("currency");
});

test("Removed file opens base: selecting a removed file switches the map to base", async ({
  page,
}) => {
  await page.goto(reviewUrl("map"));
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
  await list(page, "legacy.ts").click();
  await expect(mapState(page, "Base")).toHaveAttribute("aria-pressed", "true");
  await expect(node(page, "src/legacy.ts,")).toHaveCount(1);
  await expect(codePane(page).locator(".diff-added")).toHaveCount(0);
  await expect(codePane(page).locator(".diff-removed")).toContainText("export const legacy = 1;");
  expect(new URL(page.url()).hash).toBe("#sel=src%2Flegacy.ts&state=base&tab=diff");
});

test("selecting a new file while on base switches the map to head", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await mapState(page, "Base").click();
  await list(page, "modern.ts").click();
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
});

test("switching the map keeps a selection that exists there and drops one that doesn't", async ({
  page,
}) => {
  await page.goto(reviewUrl("map"));
  await list(page, "cart.ts").click();
  await mapState(page, "Base").click();
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
  await list(page, "modern.ts").click();
  await mapState(page, "Base").click();
  await expect(codePane(page).getByText("Select a contract, a file")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("#state=base");
});

test("a link with a selection reopens it, and an unknown id is ignored", async ({ page }) => {
  await page.goto(`${reviewUrl("diff")}#sel=src%2Fcart.tsx&state=head`);
  await expect(codePane(page).locator(".diff-added").first()).toBeVisible();
  await expect(node(page, "src/cart.tsx,").locator(".map-selected")).toHaveCount(1);
  await page.goto(`${reviewUrl("diff")}#sel=nope&state=sideways`);
  await expect(codePane(page).getByText("Select a contract, a file")).toBeVisible();
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
});

test("a selected entity's own row carries the bar; the file's bar covers only its header", async ({
  page,
}) => {
  await page.goto(reviewUrl("diff"));
  await node(page, "src/cart.tsx,").locator('[aria-label="CartRow, Changed"]').click();
  const bars = node(page, "src/cart.tsx,").locator(".map-selected");
  await expect(bars).toHaveCount(2);
  const heights = await bars.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("height")),
  );
  expect(heights.map(Number).toSorted((a, b) => a - b)).toEqual([20, 32]);
});

test("a link pasted into an open review selects, opens the folders and centres", async ({
  page,
}) => {
  await page.goto(reviewUrl("large"));
  await expect(node(page, "pkg1/file1.ts,")).toHaveCount(0);
  await page.evaluate(() => {
    location.hash = "#sel=pkg1%2Ffile1.ts&state=head";
  });
  await expect(node(page, "pkg1/file1.ts,").locator(".map-selected")).toHaveCount(1);
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
  const [target, area] = await Promise.all([
    node(page, "pkg1/file1.ts,").boundingBox(),
    page.locator("svg.map").boundingBox(),
  ]);
  if (target === null || area === null) throw new Error("map not drawn");
  expect(Math.abs(target.x + target.width / 2 - (area.x + area.width / 2))).toBeLessThan(3);
  expect(Math.abs(target.y + target.height / 2 - (area.y + area.height / 2))).toBeLessThan(3);
});

test("on a large map, folder boxes come before the file nodes in the tab order", async ({
  page,
}) => {
  await page.goto(`${reviewUrl("large")}#sel=pkg1%2Ffile1.ts&state=head`);
  const stops = await tabStops(page, 400);
  const firstNode = stops.findIndex((stop) => stop.startsWith("node:"));
  expect(firstNode).toBeGreaterThan(0);
  expect(stops.slice(firstNode).includes("folder")).toBe(false);
});

test("a link to a removed file with the wrong state opens at base", async ({ page }) => {
  await page.goto(`${reviewUrl("map")}#sel=src%2Flegacy.ts&state=head`);
  await expect(mapState(page, "Base")).toHaveAttribute("aria-pressed", "true");
  await expect(node(page, "src/legacy.ts,").locator(".map-selected")).toHaveCount(1);
});

test("the map centres on a file picked in a list", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await list(page, "modern.ts").click();
  const [target, area] = await Promise.all([
    node(page, "src/modern.ts,").boundingBox(),
    page.locator("svg.map").boundingBox(),
  ]);
  expect(target && area).toBeTruthy();
  if (target === null || area === null) return;
  expect(Math.abs(target.x + target.width / 2 - (area.x + area.width / 2))).toBeLessThan(3);
  expect(Math.abs(target.y + target.height / 2 - (area.y + area.height / 2))).toBeLessThan(3);
});

test("selecting a file inside a collapsed folder opens the folders around it", async ({ page }) => {
  await page.goto(`${reviewUrl("large")}#sel=pkg1%2Ffile1.ts&state=head`);
  await expect(node(page, "pkg1/file1.ts,")).toHaveCount(1);
  await expect(node(page, "pkg1/file1.ts,").locator(".map-selected")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "pkg0/, 40 changed files" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("an unchanged neighbour can be selected on the map", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await node(page, "src/checkout.ts").locator(".map-node-header").click();
  await expect(node(page, "src/checkout.ts").locator(".map-selected")).toHaveCount(1);
  await expect(codePane(page).getByText("Unchanged in this change.")).toBeVisible();
});

// Where Tab goes next: a short name for the area the focus is in, until it leaves the page.
async function tabStops(page: Page, limit: number): Promise<string[]> {
  // The page draws once its data is unpacked; Tab before that goes nowhere.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const stops: string[] = [];
  const next = async (): Promise<void> => {
    if (stops.length >= limit) return;
    await page.keyboard.press("Tab");
    const stop = await page.evaluate(() => {
      const active = document.activeElement;
      if (active === null || active === document.body) return "none";
      // Firefox also stops on a pane that scrolls.
      if (active.matches(".pane")) return "pane";
      if (active.closest(".header")) return "header";
      if (active.closest("section[aria-labelledby='contracts-heading']")) return "contracts";
      if (active.closest("section[aria-labelledby='files-heading']")) return "files";
      if (active.closest(".map-toolbar")) return "toolbar";
      if (active.closest(".map-folder-header, .map-collapsed")) return "folder";
      if (active.matches(".map-node-header")) return `node:${active.getAttribute("aria-label")}`;
      if (active.matches(".map-entity")) return "entity";
      if (active.closest(".code-tabs")) return "code-tab";
      if (active.closest(".diff-scroll")) return "code";
      if (active.matches(".resizer")) return "border";
      return "other";
    });
    if (stop === "none") return;
    if (stop !== "pane") stops.push(stop);
    await next();
  };
  await next();
  return stops;
}

test("the keyboard reaches contracts, files, the map and then the code, in that order", async ({
  page,
}) => {
  await page.goto(reviewUrl("map"));
  const stops = await tabStops(page, 80);
  const areas = stops.map((stop) => stop.split(":")[0]);
  const firstOfEach = areas.filter((area, index) => areas.indexOf(area) === index);
  expect(firstOfEach).toEqual([
    "header",
    "contracts",
    "files",
    "toolbar",
    "folder",
    "node",
    "entity",
    "border",
  ]);
  expect(areas.slice(-2)).toEqual(["border", "border"]);
  expect(stops.filter((stop) => stop.startsWith("node:")).map((stop) => stop.slice(5))).toEqual([
    "src/app.ts, Changed",
    "src/a.ts → src/b.ts, Renamed",
    "src/cart.ts, Changed",
    "src/modern.ts, New",
    "README.md, Changed",
    "config.yaml, Changed",
    "src/checkout.ts, Unchanged",
  ]);
});

test("with a selection, the code tabs come after the map and before the borders", async ({
  page,
}) => {
  await page.goto(`${reviewUrl("diff")}#sel=src%2Fcart.tsx&state=head`);
  const stops = await tabStops(page, 60);
  const areas = stops.map((stop) => stop.split(":")[0]);
  const firstTab = areas.indexOf("code-tab");
  expect(areas.slice(firstTab).filter((area) => area !== "code")).toEqual([
    "code-tab",
    "code-tab",
    "code-tab",
    "border",
    "border",
  ]);
  expect(areas.slice(0, firstTab).at(-1)).toMatch(/node|entity/);
});

test("Enter on a focused map node selects it", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await node(page, "src/cart.ts,").locator(".map-node-header").focus();
  await page.keyboard.press("Enter");
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
});
