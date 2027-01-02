import { expect, type Page } from "@playwright/test";
import { mapUrl, reviewUrl, test } from "./reviews.ts";

const node = (page: Page, path: string) => page.locator(`g.map-node[aria-label^="${path}"]`);
const edge = (page: Page, from: string, to: string) =>
  page.locator(`path.map-edge[data-from="${from}"][data-to="${to}"]`);

test("Changed files and neighbours", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await expect(node(page, "src/cart.ts,")).toHaveAttribute("aria-label", "src/cart.ts, Changed");
  await expect(node(page, "src/cart.ts,").locator(".map-node-header .icon-changed")).toHaveCount(1);
  await expect(node(page, "src/checkout.ts")).toHaveAttribute(
    "aria-label",
    "src/checkout.ts, Unchanged",
  );
  await expect(edge(page, "src/checkout.ts", "src/cart.ts")).toHaveCount(1);
});

test("Before and after", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await expect(node(page, "src/modern.ts")).toHaveCount(1);
  await expect(node(page, "src/legacy.ts")).toHaveCount(0);
  await expect(edge(page, "src/app.ts", "src/modern.ts")).toHaveCount(1);
  await page.getByRole("button", { name: "Base" }).click();
  await expect(node(page, "src/legacy.ts")).toHaveCount(1);
  await expect(node(page, "src/modern.ts")).toHaveCount(0);
  await expect(edge(page, "src/app.ts", "src/legacy.ts")).toHaveCount(1);
  await expect(edge(page, "src/app.ts", "src/modern.ts")).toHaveCount(0);
  await page.getByRole("button", { name: "Head" }).click();
  await expect(node(page, "src/modern.ts")).toHaveCount(1);
  await expect(node(page, "src/legacy.ts")).toHaveCount(0);
});

test("Renamed file", async ({ page }) => {
  await page.goto(mapUrl("map"));
  const renamed = node(page, "src/a.ts → src/b.ts");
  await expect(renamed).toHaveCount(1);
  await expect(renamed).toContainText("Renamed");
  await expect(renamed).toContainText("a.ts → b.ts");
  await expect(node(page, "src/b.ts")).toHaveCount(0);
});

test("Other files are never dropped", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await expect(node(page, "README.md,")).toHaveAttribute("aria-label", "README.md, Changed");
  await expect(node(page, "config.yaml,")).toHaveAttribute("aria-label", "config.yaml, Changed");
});

test("Toggle keeps positions", async ({ page }) => {
  await page.goto(mapUrl("map"));
  const before = await node(page, "src/cart.ts,").boundingBox();
  await page.getByRole("button", { name: "Base" }).click();
  expect(await node(page, "src/cart.ts,").boundingBox()).toEqual(before);
});

test("CSS and HTML connections", async ({ page }) => {
  await page.goto(mapUrl("stylesheets"));
  await expect(node(page, "styles/main.css,")).toHaveAttribute(
    "aria-label",
    "styles/main.css, Changed",
  );
  await expect(node(page, "index.html,")).toHaveAttribute("aria-label", "index.html, Unchanged");
  await expect(node(page, "styles/tokens.css,")).toHaveAttribute(
    "aria-label",
    "styles/tokens.css, Unchanged",
  );
  await expect(edge(page, "index.html", "styles/main.css")).toHaveCount(1);
  await expect(edge(page, "styles/main.css", "styles/tokens.css")).toHaveCount(1);
});

test("Entities inside a file", async ({ page }) => {
  await page.goto(mapUrl("entities"));
  const file = node(page, "src/cart.tsx,");
  await expect(file.locator('[aria-label="applyDiscount, New"]')).toContainText("applyDiscount");
  await expect(file.locator('[aria-label="CartRow, Changed"]')).toContainText("CartRow");
  await expect(file.locator('[aria-label^="keep"]')).toHaveCount(0);
  const before = await file.boundingBox();
  await page.getByRole("button", { name: "Base" }).click();
  await expect(file.locator('[aria-label="applyDiscount, New"]')).toHaveCount(0);
  expect(await file.boundingBox()).toEqual(before);
});

test("Large maps start collapsed", async ({ page }) => {
  await page.goto(mapUrl("large"));
  await expect(page.locator("g.map-node")).toHaveCount(4);
  const folder = page.getByRole("button", { name: "pkg0/, 40 changed files" });
  await expect(folder).toHaveAttribute("aria-expanded", "false");
  await expect(folder).toContainText("▸ pkg0/ · 40");
  await page.getByRole("button", { name: "Review", exact: true }).click();
  const files = page.getByRole("region", { name: /^Files/ });
  await files.locator("summary", { hasText: "Files · 160" }).click();
  await expect(files.locator(".row")).toHaveCount(160);
  await page.getByRole("button", { name: "Full map" }).click();
  await expect(page.locator('path.map-edge[data-from="pkg0/"][data-to="pkg1/"]')).toHaveCount(1);
  await expect(page.locator("path.map-edge")).toHaveCount(1);
  await expect(folder.locator("title")).toContainText("pkg0/file0.ts");
  await folder.click();
  await expect(page.locator("g.map-node[aria-label$=', Changed']")).toHaveCount(40);
  await expect(page.getByRole("button", { name: "pkg1/, 40 changed files" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  const header = page.getByRole("button", { name: "pkg0/, 40 changed files" });
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await header.click();
  await expect(page.locator("g.map-node[aria-label$=', Changed']")).toHaveCount(0);
});

test("a small map draws its folders as boxes", async ({ page }) => {
  await page.goto(mapUrl("map"));
  await expect(page.getByRole("button", { name: "src/, 5 changed files" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

// Short and wide, so the drawing is fitted to the pane's height, not its width.
const shortWindow = { width: 1600, height: 420 };

const boxOf = async (page: Page, path: string) => {
  const box = await node(page, path).locator("rect").first().boundingBox();
  if (box === null) throw new Error(`${path} is not drawn`);
  return box;
};

test("dragging moves the map as far as the pointer", async ({ page }) => {
  await page.setViewportSize(shortWindow);
  await page.goto(mapUrl("map"));
  const before = await boxOf(page, "src/cart.ts,");
  const pane = await page.locator("svg.map").boundingBox();
  if (pane === null) throw new Error("no map");
  await page.mouse.move(pane.x + 5, pane.y + 5);
  await page.mouse.down();
  await page.mouse.move(pane.x + 105, pane.y + 65, { steps: 5 });
  await page.mouse.up();
  const after = await boxOf(page, "src/cart.ts,");
  expect(after.x - before.x).toBeCloseTo(100, 0);
  expect(after.y - before.y).toBeCloseTo(60, 0);
});

const onScreenScale = (page: Page) =>
  page
    .locator("g.map-node")
    .first()
    .evaluate((element: SVGGElement) => element.getScreenCTM()?.a ?? 0);

const zoomInFully = async (page: Page, pointer: { x: number; y: number }) => {
  await page.locator("svg.map").evaluate((svg, { x, y }) => {
    const wheel = () => new WheelEvent("wheel", { deltaY: -100, clientX: x, clientY: y });
    for (let step = 0; step < 100; step += 1) svg.dispatchEvent(wheel());
  }, pointer);
};

// The drawing point under a screen position.
const under = (page: Page, pointer: { x: number; y: number }) =>
  page
    .locator("g.map-node")
    .first()
    .evaluate((element: SVGGElement, { x, y }) => {
      const point = new DOMPoint(x, y).matrixTransform(element.getScreenCTM()?.inverse());
      return { x: point.x, y: point.y };
    }, pointer);

// A large map is fitted far below readable size, so only a high enough limit gets there.
test("zooming goes past readable size and stays under the pointer", async ({ page }) => {
  await page.setViewportSize(shortWindow);
  await page.goto(mapUrl("large"));
  await page.getByRole("button", { name: "pkg0/, 40 changed files" }).click();
  const box = await boxOf(page, "pkg0/file0.ts,");
  // Whole pixels: a wheel event drops fractions.
  const pointer = { x: Math.round(box.x), y: Math.round(box.y) };
  const before = await under(page, pointer);
  await zoomInFully(page, pointer);
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(3, 1);
  const after = await under(page, pointer);
  expect(after.x).toBeCloseTo(before.x, 0);
  expect(after.y).toBeCloseTo(before.y, 0);
});

test("closing a folder while zoomed in keeps its size and place", async ({ page }) => {
  await page.setViewportSize(shortWindow);
  await page.goto(mapUrl("large"));
  await page.getByRole("button", { name: "pkg0/, 40 changed files" }).click();
  const header = page.getByRole("button", { name: "pkg0/, 40 changed files" });
  const corner = await header.boundingBox();
  if (corner === null) throw new Error("no folder header");
  await zoomInFully(page, { x: corner.x, y: corner.y });
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(3, 1);
  const zoomed = await header.boundingBox();
  await header.dispatchEvent("click");
  await expect(header).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(3, 1);
  const closed = await header.boundingBox();
  expect(closed?.x).toBeCloseTo(zoomed?.x ?? 0, -1);
  expect(closed?.y).toBeCloseTo(zoomed?.y ?? 0, -1);
});

const dragALittle = async (page: Page) => {
  const pane = await page.locator("svg.map").boundingBox();
  if (pane === null) throw new Error("no map");
  await page.mouse.move(pane.x + 5, pane.y + 5);
  await page.mouse.down();
  await page.mouse.move(pane.x + 45, pane.y + 25, { steps: 4 });
  await page.mouse.up();
};

const inPane = async (page: Page, name: string) => {
  const pane = await page.locator("svg.map").boundingBox();
  const box = await page.getByRole("button", { name }).boundingBox();
  if (pane === null || box === null) return false;
  const across = box.x >= pane.x && box.x + box.width <= pane.x + pane.width;
  return across && box.y >= pane.y && box.y + box.height <= pane.y + pane.height;
};

const folderName = "pkg0/, 40 changed files";

test("a map that was only dragged is fitted again, in view, when a folder closes", async ({
  page,
}) => {
  await page.setViewportSize(shortWindow);
  await page.goto(mapUrl("large"));
  const closed = await onScreenScale(page);
  const folder = page.getByRole("button", { name: folderName });
  await folder.click();
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => onScreenScale(page)).toBeLessThan(closed / 2);
  // In and back out again still counts as not zoomed.
  await page.locator("svg.map").evaluate((svg) => {
    for (const deltaY of [-100, -100, -100, 100, 100, 100]) {
      svg.dispatchEvent(new WheelEvent("wheel", { deltaY }));
    }
  });
  await dragALittle(page);
  await folder.dispatchEvent("click");
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(closed, 2);
  await expect.poll(() => inPane(page, folderName)).toBe(true);
});

test("the wheel zooms out, also from a size kept after closing a folder", async ({ page }) => {
  await page.setViewportSize(shortWindow);
  await page.goto(mapUrl("large"));
  const wheel = (deltaY: number) => page.locator("svg.map").dispatchEvent("wheel", { deltaY });
  const start = await onScreenScale(page);
  await wheel(-100);
  await wheel(-100);
  await wheel(100);
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(start * 1.1, 3);

  await page.getByRole("button", { name: "Fit" }).click();
  const folder = page.getByRole("button", { name: folderName });
  await folder.dispatchEvent("click");
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await wheel(-100);
  const open = await onScreenScale(page);
  // Closed again, the zoom is far under the smallest step.
  await folder.dispatchEvent("click");
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(open, 3);
  await wheel(100);
  await wheel(-100);
  // Out can go no further, so only the step back in shows.
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(open * 1.1, 3);
});

test("zooming in never shrinks a map that a larger window left over the limit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 500 });
  await page.goto(mapUrl("large"));
  await zoomInFully(page, { x: 400, y: 250 });
  await page.setViewportSize({ width: 1900, height: 1200 });
  const enlarged = await onScreenScale(page);
  await page.locator("svg.map").dispatchEvent("wheel", { deltaY: -100 });
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(enlarged, 3);
});

test("a large map opens on the selection at a readable size, with Focus, Fit all and an overview", async ({
  page,
}) => {
  await page.setViewportSize(shortWindow);
  await page.goto(`${reviewUrl("large")}#sel=pkg0%2Ffile0.ts&view=map`);
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(1, 1);
  await page.getByRole("button", { name: "Fit all" }).click();
  const overview = page.locator("svg.overview");
  await expect(overview).toHaveCount(0);
  await expect.poll(() => onScreenScale(page)).toBeLessThan(0.75);
  await page.getByRole("button", { name: /^Focus: / }).click();
  await expect.poll(() => onScreenScale(page)).toBeCloseTo(1, 1);
  await expect(overview).toBeVisible();
  await expect(page.locator("g.map-node:has(.map-selected)")).toBeInViewport();
});
