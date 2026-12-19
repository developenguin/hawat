import { expect, type Page, test } from "@playwright/test";
import { reviewUrl } from "./reviews.ts";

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
