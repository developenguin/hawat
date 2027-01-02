import { expect, type Locator, type Page } from "@playwright/test";
import { openMap, reviewUrl, test, showCode } from "./reviews.ts";

const codePane = (page: Page) => page.getByRole("region", { name: "Detail", exact: true });
const contracts = (page: Page) => page.getByRole("region", { name: "Contracts" });
const files = (page: Page) => page.getByRole("region", { name: /^Files/ });
const background = (locator: Locator) =>
  locator.first().evaluate((element) => getComputedStyle(element).backgroundColor);

test("Contracts and files told apart: breaking first, file cards against tree rows", async ({
  page,
}) => {
  await page.goto(reviewUrl("rich"));
  await expect(contracts(page).getByRole("heading", { level: 3 }).first()).toContainText(
    "Breaking",
  );
  expect(await background(contracts(page).locator(".file-card"))).not.toBe(
    await background(files(page).locator(".row")),
  );
  await expect(contracts(page).locator(".card").first()).toContainText(/consumers?|not tracked/);
});

test("Large change folds safe items: the breaking one shows, the rest open on request", async ({
  page,
}) => {
  await page.goto(reviewUrl("folding"));
  const card = contracts(page).locator(".card", { hasText: "price" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("1 consumer · 1 not changed");
  await expect(files(page).locator(".row").first()).toBeHidden();
  const others = contracts(page).locator("summary", { hasText: "other contracts" });
  await expect(others).toHaveText("25 other contracts");
  await expect(contracts(page).locator(".card", { hasText: "added0" })).toBeHidden();
  await others.click();
  await expect(contracts(page).locator(".card", { hasText: "added0" })).toBeVisible();
});

test("a selection from a link unfolds the group it is in, and only that one", async ({ page }) => {
  await page.goto(`${reviewUrl("folding")}#sel=config%2Fsetting3.ts`);
  await expect(files(page).locator(".row", { hasText: "setting3.ts" })).toBeVisible();
  await expect(contracts(page).locator(".card", { hasText: "added0" })).toBeHidden();
});

test("the first breaking contract is picked on load, and a summary name picks its own", async ({
  page,
}) => {
  await page.goto(reviewUrl("folding"));
  await expect(codePane(page).getByRole("region", { name: "Contract" })).toContainText("price");
  expect(new URL(page.url()).hash).toBe("");
  await page.locator("summary", { hasText: "Files ·" }).click();
  await page.getByRole("button", { name: "setting0.ts", exact: true }).click();
  await openMap(page);
  await page.getByRole("paragraph").getByRole("button", { name: "price" }).click();
  await expect(codePane(page).getByRole("region", { name: "Contract" })).toContainText("price");
});

test("Full map on request: a tab over both columns that Escape leaves", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await expect(page.locator("svg.map")).toHaveCount(0);
  await openMap(page);
  await expect(page.locator('g.map-node[aria-label^="src/cart.ts,"]')).toBeVisible();
  await expect(page.getByRole("group", { name: "State" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Contracts and files" })).toBeHidden();
  expect(new URL(page.url()).hash).toBe("#view=map");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Contracts and files" })).toBeVisible();
});

test("pan and zoom are kept while switching tabs", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await openMap(page);
  const node = page.locator('g.map-node[aria-label^="src/cart.ts,"] rect').first();
  await page.locator("svg.map").dispatchEvent("wheel", { deltaY: -100 });
  const zoomed = await node.boundingBox();
  await page.keyboard.press("Escape");
  await openMap(page);
  expect(await node.boundingBox()).toEqual(zoomed);
});

test("Every changed file reachable: an image and a lockfile are listed and open", async ({
  page,
}) => {
  await page.goto(reviewUrl("rich"));
  await Promise.all(
    ["logo.png", "pnpm-lock.yaml"].map((name) =>
      expect(files(page).getByRole("button", { name, exact: true })).toBeVisible(),
    ),
  );
  await files(page).getByRole("button", { name: "logo.png", exact: true }).click();
  await showCode(page);
  await expect(codePane(page)).toContainText("Content not included in the review.");
});

test("a link without a selection doesn't move the map of an open review", async ({ page }) => {
  await page.goto(`${reviewUrl("folding")}#view=map`);
  const node = page.locator('g.map-node[aria-label^="src/price.ts,"] rect').first();
  const before = await node.boundingBox();
  await page.evaluate(() => {
    location.hash = "#view=map&state=base";
  });
  await expect(page.getByRole("button", { name: "Base" })).toHaveAttribute("aria-pressed", "true");
  // The map centres after it has drawn: give it two frames.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  expect(await node.boundingBox()).toEqual(before);
});

test("a card or a file row is picked by a click anywhere on it", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  const row = files(page).locator(".row", { hasText: "logo.png" });
  // Forced: the click lands where the text is, on the button stretched over the row.
  await row.locator(".meta").click({ force: true });
  await expect(codePane(page).getByRole("heading", { level: 2 })).toContainText("logo.png");
  const card = contracts(page).locator(".card", { hasText: "formatCurrency" });
  await card.locator(".note").first().click({ force: true });
  await expect(codePane(page).getByRole("heading", { level: 2 })).toContainText("formatCurrency");
});
