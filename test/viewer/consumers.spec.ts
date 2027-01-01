import { expect, type Page } from "@playwright/test";
import { reviewUrl, showCode, test } from "./reviews.ts";

const detail = (page: Page) => page.getByRole("region", { name: "Detail", exact: true });
const consumers = (page: Page) => page.getByRole("region", { name: "Consumers" });
const code = (page: Page) => page.getByRole("region", { name: "Code", exact: true });
const card = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const at = (page: Page, sel: string) =>
  page.goto(`${reviewUrl("consumers")}#sel=${encodeURIComponent(sel)}`);
const read = "src/api.ts#contract:function:read";

test("Consumers not changed first, and a long list shows the rest on request", async ({ page }) => {
  await at(page, read);
  await expect(detail(page).getByRole("heading", { level: 2 })).toHaveText("read · src/api.ts");
  await expect(consumers(page).getByRole("heading")).toHaveText("Consumers · 23");
  const rows = consumers(page).locator(".consumer");
  await expect(rows).toHaveCount(20);
  await expect(rows.first()).toContainText("not changed");
  await consumers(page).getByRole("button", { name: "Show all 23" }).click();
  await expect(rows).toHaveCount(23);
  await expect(rows.last()).toContainText("src/updated.ts");
  await expect(rows.last().locator(".meta")).toHaveText("changed");
});

test("Re-exported name is followed to its importer, and another name is not listed", async ({
  page,
}) => {
  await at(page, read);
  await expect(consumers(page)).toContainText("src/far.ts");
  await consumers(page).getByRole("button", { name: "Show all 23" }).click();
  await expect(consumers(page)).not.toContainText("src/writer.ts");
  await expect(consumers(page)).not.toContainText("src/index.ts");
});

test("No consumers", async ({ page }) => {
  await at(page, "src/lonely.ts#contract:function:alone");
  await expect(consumers(page)).toContainText("No consumers found in this repository");
});

test("Consumers not tracked", async ({ page }) => {
  await at(page, "styles/main.css#contract:css-class:.old");
  await expect(consumers(page)).toContainText("Consumers are not tracked for this kind");
});

test("Consumers of a changed file: the page that links a stylesheet", async ({ page }) => {
  await at(page, "styles/main.css");
  await expect(consumers(page)).toContainText("index.html");
});

test("Code only on request, and it closes again", async ({ page }) => {
  await at(page, read);
  await expect(detail(page).locator(".diff")).toHaveCount(0);
  await showCode(page);
  await expect(code(page).locator(".diff-added").first()).toBeVisible();
  await page.getByRole("button", { name: "Hide code" }).click();
  await expect(detail(page).locator(".diff")).toHaveCount(0);
  await showCode(page);
  await card(page, "alone").click();
  await expect(detail(page).locator(".diff")).toHaveCount(0);
});

test("Consumer code: the import lines marked, a way back, and a link that reopens it", async ({
  page,
}) => {
  await at(page, read);
  await consumers(page).getByRole("button", { name: "Show code of src/far.ts" }).click();
  const table = code(page).getByRole("table", { name: "src/far.ts in full" });
  await expect(table.locator("tr[aria-current='true']")).toHaveText([/import \{ read \}/]);
  const url = page.url();
  expect(new URL(url).hash).toContain("&code=head&consumer=src%2Ffar.ts");
  await code(page).getByRole("button", { name: "← Back to read" }).click();
  await expect(code(page).locator(".diff-added").first()).toBeVisible();
  await page.goto(reviewUrl("map"));
  await page.goto(url);
  await expect(table.locator("tr[aria-current='true']")).toHaveCount(1);
});

test("a changed consumer has its diff too", async ({ page }) => {
  await at(page, read);
  await consumers(page).getByRole("button", { name: "Show all 23" }).click();
  await consumers(page).getByRole("button", { name: "Show code of src/updated.ts" }).click();
  await code(page).getByRole("button", { name: "Diff" }).click();
  await expect(code(page).locator(".diff-added")).toContainText("1, true");
});

test("Whole-module import: listed for each contract of the module", async ({ page }) => {
  await at(page, read);
  await consumers(page)
    .getByRole("button", { name: /^Show all/ })
    .click();
  await expect(consumers(page)).toContainText("src/whole.ts");
  await at(page, "src/api.ts#contract:variable:write");
  await expect(consumers(page)).toContainText("src/whole.ts");
});

test("asking for a consumer's code again brings it back into view", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 500 });
  await at(page, read);
  const button = consumers(page).getByRole("button", { name: "Show code of src/far.ts" });
  await button.click();
  const marked = code(page).locator("tr[aria-current='true']");
  await expect(marked).toBeInViewport();
  await button.click();
  await expect(marked).toBeInViewport();
});

test("a file that can't be parsed still says whether anything imports it", async ({ page }) => {
  await page.goto(`${reviewUrl("rich")}#sel=src%2Fbroken.ts`);
  await expect(consumers(page)).toContainText("No consumers found in this repository");
});
