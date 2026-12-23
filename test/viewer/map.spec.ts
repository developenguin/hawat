import { expect, type Page } from "@playwright/test";
import { reviewUrl, test } from "./reviews.ts";

const node = (page: Page, path: string) => page.locator(`g.map-node[aria-label^="${path}"]`);
const edge = (page: Page, from: string, to: string) =>
  page.locator(`path.map-edge[data-from="${from}"][data-to="${to}"]`);

test("Changed files and neighbours", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await expect(node(page, "src/cart.ts,")).toHaveAttribute("aria-label", "src/cart.ts, Changed");
  await expect(node(page, "src/cart.ts,")).toContainText("~");
  await expect(node(page, "src/checkout.ts")).toHaveAttribute(
    "aria-label",
    "src/checkout.ts, Unchanged",
  );
  await expect(edge(page, "src/checkout.ts", "src/cart.ts")).toHaveCount(1);
});

test("Before and after", async ({ page }) => {
  await page.goto(reviewUrl("map"));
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
  await page.goto(reviewUrl("map"));
  const renamed = node(page, "src/a.ts → src/b.ts");
  await expect(renamed).toHaveCount(1);
  await expect(renamed).toContainText("Renamed");
  await expect(renamed).toContainText("a.ts → b.ts");
  await expect(node(page, "src/b.ts")).toHaveCount(0);
});

test("Other files are never dropped", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await expect(node(page, "README.md,")).toHaveAttribute("aria-label", "README.md, Changed");
  await expect(node(page, "config.yaml,")).toHaveAttribute("aria-label", "config.yaml, Changed");
});

test("Toggle keeps positions", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  const before = await node(page, "src/cart.ts,").boundingBox();
  await page.getByRole("button", { name: "Base" }).click();
  expect(await node(page, "src/cart.ts,").boundingBox()).toEqual(before);
});

test("CSS and HTML connections", async ({ page }) => {
  await page.goto(reviewUrl("stylesheets"));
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
  await page.goto(reviewUrl("entities"));
  const file = node(page, "src/cart.tsx,");
  await expect(file.locator('[aria-label="applyDiscount, New"]')).toContainText("+ applyDiscount");
  await expect(file.locator('[aria-label="CartRow, Changed"]')).toContainText("~ CartRow");
  await expect(file.locator('[aria-label^="keep"]')).toHaveCount(0);
  const before = await file.boundingBox();
  await page.getByRole("button", { name: "Base" }).click();
  await expect(file.locator('[aria-label="applyDiscount, New"]')).toHaveCount(0);
  expect(await file.boundingBox()).toEqual(before);
});

test("Large maps start collapsed", async ({ page }) => {
  await page.goto(reviewUrl("large"));
  await expect(page.locator("g.map-node")).toHaveCount(4);
  const folder = page.getByRole("button", { name: "pkg0/, 40 changed files" });
  await expect(folder).toHaveAttribute("aria-expanded", "false");
  await expect(folder).toContainText("▸ pkg0/ · 40");
  await expect(page.getByRole("heading", { name: "Files · 160" })).toBeVisible();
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
  await page.goto(reviewUrl("map"));
  await expect(page.getByRole("button", { name: "src/, 5 changed files" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});
