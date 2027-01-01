import { expect, type Page } from "@playwright/test";
import { mapUrl, openMap, openReview, reviewUrl, test } from "./reviews.ts";

const graph = (page: Page) => page.getByRole("region", { name: "Around it" });
const node = (page: Page, path: string) => page.locator(`g.map-node[aria-label^="${path}"]`);
const unchanged = (page: Page) => page.getByRole("checkbox", { name: "Show unchanged files" });

test("Graph of the selected item: its consumers and what its file imports", async ({ page }) => {
  await page.goto(
    `${reviewUrl("consumers")}#sel=${encodeURIComponent("src/api.ts#contract:function:read")}`,
  );
  const users = graph(page).getByRole("region", { name: "Used by" });
  await expect(users.getByRole("button")).toHaveCount(8);
  await expect(users.getByRole("button").first()).toHaveText("src/updated.ts");
  await expect(users.getByRole("button").first().locator(".icon-changed")).toBeVisible();
  await expect(users).toContainText("+15 more");
  const imports = graph(page).getByRole("region", { name: "Its file imports" });
  await expect(imports.getByRole("button")).toHaveText(["src/start.ts"]);
  await imports.getByRole("button").click();
  const detail = page.getByRole("region", { name: "Detail", exact: true });
  await expect(detail.getByRole("heading", { level: 2 })).toHaveText("src/start.ts");
  await expect(graph(page)).toContainText("Only files in this review");
  await expect(users.getByRole("button")).toHaveText(["src/api.ts"]);
});

test("Hide unchanged files, and show them again as before", async ({ page }) => {
  await page.goto(mapUrl("map"));
  const neighbour = node(page, "src/checkout.ts");
  const changed = node(page, "src/cart.ts,").locator("rect").first();
  await expect(neighbour).toHaveCount(1);
  await page.getByRole("button", { name: "Fit all" }).click();
  const before = await changed.boundingBox();
  await page.locator("svg.map").dispatchEvent("wheel", { deltaY: -100 });
  await unchanged(page).uncheck();
  await expect(neighbour).toHaveCount(0);
  await expect(page.locator("g.map-node[aria-label$=', Unchanged']")).toHaveCount(0);
  await expect(page.locator('path.map-edge[data-from="src/checkout.ts"]')).toHaveCount(0);
  await expect(
    page.locator('path.map-edge[data-from="src/app.ts"][data-to="src/modern.ts"]'),
  ).toHaveCount(1);
  await expect(node(page, "src/cart.ts,")).toHaveCount(1);
  expect(new URL(page.url()).hash).toContain("unchanged=hidden");
  await unchanged(page).check();
  await expect(neighbour).toHaveCount(1);
  expect(await changed.boundingBox()).toEqual(before);
});

test("a folder the reader opened stays open, and a hidden selection stays selected", async ({
  page,
}) => {
  await page.goto(mapUrl("large"));
  const folder = page.getByRole("button", { name: "pkg0/, 40 changed files" });
  await folder.click();
  await unchanged(page).uncheck();
  await unchanged(page).check();
  await expect(folder).toHaveAttribute("aria-expanded", "true");
  await page.goto(`${reviewUrl("map")}#sel=src%2Fcheckout.ts&view=map&unchanged=hidden`);
  await expect(page.locator(".map-selected")).toHaveCount(0);
  await openReview(page);
  await expect(page.getByRole("region", { name: "Detail", exact: true })).toContainText(
    "src/checkout.ts",
  );
  await openMap(page);
  await unchanged(page).check();
  await expect(node(page, "src/checkout.ts").locator(".map-selected")).toHaveCount(1);
});

test("the graph fits a narrow window, marks changed files and says when imports weren't read", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto(`${reviewUrl("rich")}#sel=src%2Fbroken.ts`);
  const imports = graph(page).getByRole("region", { name: "Imports" });
  await expect(imports).toContainText("Not read");
  await page.goto(
    `${reviewUrl("consumers")}#sel=${encodeURIComponent("src/api.ts#contract:function:read")}`,
  );
  const users = graph(page).getByRole("region", { name: "Used by" });
  await expect(users.getByRole("button").first()).toHaveAttribute("title", "Changed");
  const box = await users.boundingBox();
  expect(box?.width).toBeGreaterThan(300);
});
