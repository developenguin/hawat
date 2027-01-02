import { expect, type Page } from "@playwright/test";
import { mapUrl, openMap, openReview, reviewUrl, test, showCode } from "./reviews.ts";

const codePane = (page: Page) => page.getByRole("region", { name: "Detail", exact: true });
const node = (page: Page, path: string) => page.locator(`g.map-node[aria-label^="${path}"]`);
const mapState = (page: Page, name: string) =>
  page.getByRole("group", { name: "State" }).getByRole("button", { name });
const list = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("selecting a file on the map shows its diff, marks the node and is kept in the link", async ({
  page,
}) => {
  await page.goto(mapUrl("map"));
  // The map opens zoomed in on the selection; this shows all of it.
  await page.getByRole("button", { name: "Fit all" }).click();
  await node(page, "src/cart.ts,").locator(".map-node-header").click();
  await showCode(page);
  await expect(codePane(page).locator(".diff-added")).toContainText("export const cart = 2;");
  expect(new URL(page.url()).hash).toBe("#sel=src%2Fcart.ts&state=head&code=diff");
  await openMap(page);
  await expect(node(page, "src/cart.ts,").locator(".map-selected")).toHaveCount(1);
});

test("selecting a contract marks its file and its entity on the map", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await list(page, "CartRow").click();
  await openMap(page);
  const file = node(page, "src/cart.tsx,");
  await expect(file.locator(".map-selected")).toHaveCount(2);
  const row = file.locator('[aria-label="CartRow, Changed"]');
  await expect(row).toHaveAttribute("aria-current", "true");
  await expect(row.locator(".map-selected")).toHaveCount(1);
});

test("selecting an entity on the map shows the diff of that entity only", async ({ page }) => {
  await page.goto(mapUrl("diff"));
  await node(page, "src/cart.tsx,").locator('[aria-label="CartRow, Changed"]').click();
  await showCode(page);
  const pane = codePane(page);
  await expect(pane.getByRole("region", { name: "Contract" })).toContainText("CartRow");
  await expect(pane.getByText("Only changes to the entity itself are shown")).toBeVisible();
  await expect(pane.locator(".diff-code", { hasText: "export const total = 1" })).toHaveCount(0);
  await expect(pane.locator(".diff-added .diff-code").first()).toContainText("currency");
});

test("Removed file opens base: selecting a removed file switches the map to base", async ({
  page,
}) => {
  await page.goto(mapUrl("map"));
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
  await openReview(page);
  await list(page, "legacy.ts").click();
  await showCode(page);
  await expect(codePane(page).locator(".diff-added")).toHaveCount(0);
  await expect(codePane(page).locator(".diff-removed")).toContainText("export const legacy = 1;");
  expect(new URL(page.url()).hash).toBe("#sel=src%2Flegacy.ts&state=base&code=diff");
  await openMap(page);
  await expect(mapState(page, "Base")).toHaveAttribute("aria-pressed", "true");
  await expect(node(page, "src/legacy.ts,")).toHaveCount(1);
});

test("selecting a new file while on base switches the map to head", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await mapState(page, "Base").click();
  await openReview(page);
  await list(page, "modern.ts").click();
  await openMap(page);
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
});

test("switching the map keeps a selection that exists there and drops one that doesn't", async ({
  page,
}) => {
  await page.goto(reviewUrl("map"));
  const toBase = async () => {
    await openMap(page);
    await mapState(page, "Base").click();
    await openReview(page);
  };
  await list(page, "cart.ts").click();
  await showCode(page);
  await toBase();
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
  await list(page, "modern.ts").click();
  await toBase();
  await expect(codePane(page).getByText("Pick a contract or file")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("#state=base");
});

test("a link with a selection reopens it, and an unknown id is ignored", async ({ page }) => {
  await page.goto(`${reviewUrl("diff")}#sel=src%2Fcart.tsx&state=head&code=diff`);
  await expect(codePane(page).locator(".diff-added").first()).toBeVisible();
  await openMap(page);
  await expect(node(page, "src/cart.tsx,").locator(".map-selected")).toHaveCount(1);
  await page.goto(`${reviewUrl("diff")}#sel=nope&view=sideways&state=sideways`);
  await expect(codePane(page).getByRole("region", { name: "Contract" })).toBeVisible();
  await openMap(page);
  await expect(mapState(page, "Head")).toHaveAttribute("aria-pressed", "true");
});

test("a selected entity's own row carries the bar; the file's bar covers only its header", async ({
  page,
}) => {
  await page.goto(mapUrl("diff"));
  await node(page, "src/cart.tsx,").locator('[aria-label="CartRow, Changed"]').click();
  await openMap(page);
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
  await page.goto(mapUrl("large"));
  await expect(node(page, "pkg1/file1.ts,")).toHaveCount(0);
  await page.evaluate(() => {
    location.hash = "#sel=pkg1%2Ffile1.ts&view=map&state=head";
  });
  await expect(node(page, "pkg1/file1.ts,").locator(".map-selected")).toHaveCount(1);
  const [target, area] = await Promise.all([
    node(page, "pkg1/file1.ts,").boundingBox(),
    page.locator("svg.map").boundingBox(),
  ]);
  if (target === null || area === null) throw new Error("map not drawn");
  expect(Math.abs(target.x + target.width / 2 - (area.x + area.width / 2))).toBeLessThan(3);
  expect(Math.abs(target.y + target.height / 2 - (area.y + area.height / 2))).toBeLessThan(3);
  await openReview(page);
  await showCode(page);
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
});

test("on a large map, folder boxes come before the file nodes in the tab order", async ({
  page,
}) => {
  await page.goto(`${reviewUrl("large")}#sel=pkg1%2Ffile1.ts&view=map&state=head`);
  const stops = await tabStops(page, 400);
  const firstNode = stops.findIndex((stop) => stop.startsWith("node:"));
  expect(firstNode).toBeGreaterThan(0);
  expect(stops.slice(firstNode).includes("folder")).toBe(false);
});

test("a link to a removed file with the wrong state opens at base", async ({ page }) => {
  await page.goto(`${reviewUrl("map")}#sel=src%2Flegacy.ts&view=map&state=head`);
  await expect(mapState(page, "Base")).toHaveAttribute("aria-pressed", "true");
  await expect(node(page, "src/legacy.ts,").locator(".map-selected")).toHaveCount(1);
});

test("the map centres on a file picked in a list", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await list(page, "modern.ts").click();
  await openMap(page);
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
  await page.goto(`${reviewUrl("large")}#sel=pkg1%2Ffile1.ts&view=map&state=head`);
  await expect(node(page, "pkg1/file1.ts,")).toHaveCount(1);
  await expect(node(page, "pkg1/file1.ts,").locator(".map-selected")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "pkg0/, 40 changed files" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("an unchanged neighbour can be selected on the map", async ({ page }) => {
  await page.goto(mapUrl("map"));
  // The map opens zoomed in on the selection; this shows all of it.
  await page.getByRole("button", { name: "Fit all" }).click();
  await node(page, "src/checkout.ts").locator(".map-node-header").click();
  await expect(codePane(page).getByText("Unchanged in this change.")).toBeVisible();
  await openMap(page);
  await expect(node(page, "src/checkout.ts").locator(".map-selected")).toHaveCount(1);
});

// Where Tab goes next: a short name for the area the focus is in, until it leaves the page.
async function tabStops(page: Page, limit: number): Promise<string[]> {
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
      if (active.closest(".summary")) return "summary";
      if (active.closest(".screen-tabs")) return "screen-tab";
      if (active.closest("section[aria-labelledby='contracts-heading']")) return "contracts";
      if (active.closest("section[aria-labelledby='files-heading']")) return "files";
      if (active.closest(".map-toolbar")) return "toolbar";
      if (active.closest(".map-folder-header, .map-collapsed")) return "folder";
      if (active.matches(".map-node-header")) return `node:${active.getAttribute("aria-label")}`;
      if (active.matches(".map-entity")) return "entity";
      if (active.closest(".code-tabs")) return "code-tab";
      if (active.closest(".code-heading")) return "hide-code";
      if (active.closest(".consumer")) return "consumer";
      if (active.closest(".around")) return "graph";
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

const areasOf = (stops: string[]) => stops.map((stop) => stop.split(":")[0]);
const firstOfEach = (areas: unknown[]) =>
  areas.filter((area, index) => areas.indexOf(area) === index);

test("the keyboard reaches the tabs, contracts, files and then the code", async ({ page }) => {
  await page.goto(`${reviewUrl("map")}#sel=src%2Fcart.ts&code=diff`);
  const areas = areasOf(await tabStops(page, 80));
  expect(firstOfEach(areas)).toEqual([
    "header",
    "screen-tab",
    "contracts",
    "files",
    "hide-code",
    "code-tab",
    "consumer",
    "graph",
    "border",
  ]);
  expect(areas.at(-1)).toBe("border");
});

test("on the full map the keyboard goes from the tabs into the map", async ({ page }) => {
  await page.goto(mapUrl("map"));
  const stops = await tabStops(page, 80);
  expect(firstOfEach(areasOf(stops))).toEqual([
    "header",
    "screen-tab",
    "toolbar",
    "folder",
    "node",
    "entity",
  ]);
  expect(stops.filter((stop) => stop.startsWith("node:")).map((stop) => stop.slice(5))).toEqual([
    "src/app.ts, Changed",
    "src/a.ts → src/b.ts, Breaking, Renamed",
    "src/cart.ts, Changed",
    "src/modern.ts, New",
    "README.md, Changed",
    "config.yaml, Changed",
    "src/checkout.ts, Unchanged",
  ]);
});

test("Enter on a focused map node selects it", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await node(page, "src/cart.ts,").locator(".map-node-header").focus();
  await page.keyboard.press("Enter");
  await showCode(page);
  await expect(codePane(page).locator(".diff")).toHaveCount(1);
});
