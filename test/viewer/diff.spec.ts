import { expect, type Page, test } from "@playwright/test";
import { reviewUrl } from "./reviews.ts";

const codePane = (page: Page) => page.getByRole("region", { name: "Code", exact: true });
const select = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

test("a selected file shows its diff with both line numbers, a symbol and the status", async ({
  page,
}) => {
  await page.goto(reviewUrl("diff"));
  await select(page, "cart.tsx");
  const pane = codePane(page);
  const added = pane.locator(".diff-added").first();
  await expect(added.locator(".diff-sign")).toHaveText("+Added");
  await expect(added.locator(".diff-number").first()).toHaveText("");
  const removed = pane.locator(".diff-removed").first();
  await expect(removed.locator(".diff-sign")).toHaveText("−Removed");
  await expect(removed.locator(".diff-number").nth(1)).toHaveText("");
  await expect(pane.locator(".diff-added .diff-code").first()).toContainText("currency");
  await expect(pane.locator(".diff-removed .diff-code").first()).toContainText("CartRow");
});

test("code is highlighted in the categories of the palette", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await select(page, "cart.tsx");
  const keyword = codePane(page).locator(".diff-added .syn-keyword", { hasText: "export" });
  await expect(keyword.first()).toBeVisible();
  const color = await keyword.first().evaluate((element) => getComputedStyle(element).color);
  const text = await codePane(page)
    .locator(".diff-code")
    .first()
    .evaluate((element) => getComputedStyle(element).color);
  expect(color).not.toBe(text);
});

test("unchanged lines between changes are folded and open on a click", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await select(page, "cart.tsx");
  const pane = codePane(page);
  const gap = pane.getByRole("button", { name: /\d+ lines unchanged/ });
  await expect(gap).toHaveCount(1);
  const before = await pane.locator(".diff-line").count();
  await gap.click();
  await expect(pane.getByRole("button", { name: /unchanged/ })).toHaveCount(0);
  expect(await pane.locator(".diff-line").count()).toBeGreaterThan(before);
  await expect(pane.locator(".diff-code", { hasText: "filler6" })).toHaveCount(1);
});

test("a contract shows its before and after, and only its own lines of the file", async ({
  page,
}) => {
  await page.goto(reviewUrl("diff"));
  await select(page, "CartRow");
  const pane = codePane(page);
  await expect(pane.getByRole("region", { name: "Contract" })).toContainText("Breaking");
  await expect(pane.getByText("Before", { exact: true })).toBeVisible();
  await expect(pane.getByText("After", { exact: true })).toBeVisible();
  await expect(pane.locator(".diff-added .diff-code").first()).toContainText("currency");
  await expect(pane.locator(".diff-code", { hasText: "export const total = 1" })).toHaveCount(0);
  await expect(pane.getByRole("button", { name: /2 changed/ })).toHaveCount(1);
  await expect(pane.getByText("Only the lines of CartRow are shown")).toBeVisible();
});

test("a removed file shows every line as removed", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  await select(page, "legacy.ts");
  const pane = codePane(page);
  await expect(pane.locator(".diff-added")).toHaveCount(0);
  await expect(pane.locator(".diff-removed")).toHaveCount(1);
  await expect(pane.locator(".diff-removed")).toContainText("export const legacy = 1;");
  await expect(pane.locator(".diff-removed .diff-sign")).toHaveText("−Removed");
});

test("a new file shows every line as added", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  await select(page, "added.ts");
  const pane = codePane(page);
  await expect(pane.locator(".diff-removed")).toHaveCount(0);
  await expect(pane.locator(".diff-added")).toHaveCount(1);
});

test("Unparseable file: a note and its text diff, the rest of the review intact", async ({
  page,
}) => {
  await page.goto(reviewUrl("rich"));
  await select(page, "broken.ts");
  const pane = codePane(page);
  await expect(pane.getByText("Couldn't be parsed; shown as text")).toBeVisible();
  await expect(pane.locator(".diff-removed .diff-code")).toHaveText("export const ok = 1;");
  await expect(pane.locator(".diff-added .diff-code")).toHaveText("export const ok = ;");
  await expect(pane.locator(".syn-keyword")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Contracts" })).toBeVisible();
  await expect(page.locator("g.map-node").first()).toBeVisible();
  await expect(page.locator('g.map-node[aria-label^="src/broken.ts"] .map-entity')).toHaveCount(0);
});

test("a lockfile and a binary file show their state, not their content", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  await select(page, "pnpm-lock.yaml");
  const pane = codePane(page);
  await expect(pane).toContainText("+812 −40");
  await expect(pane).toContainText("Content not included in the review.");
  await expect(pane.locator(".diff")).toHaveCount(0);
  await select(page, "logo.png");
  await expect(pane).toContainText("Content not included in the review.");
  await expect(pane.locator(".diff")).toHaveCount(0);
});

test("a file with only a note says no lines changed", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await select(page, "src/a.ts → src/b.ts");
  const pane = codePane(page);
  await expect(pane).toContainText("Renamed");
  await expect(pane).toContainText("No lines changed.");
});

test("Statuses never rely on colour alone", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  const nodes = page.locator("g.map-node[aria-label]");
  const labels = await nodes.evaluateAll((elements) =>
    elements.map((element) => ({
      name: element.getAttribute("aria-label") ?? "",
      text: element.textContent ?? "",
    })),
  );
  expect(labels.length).toBeGreaterThan(5);
  for (const { name, text } of labels) {
    const status = name.split(", ").at(-1) ?? "";
    expect(["New", "Changed", "Removed", "Renamed", "Unchanged"]).toContain(status);
    expect(text).toContain(status);
    if (status !== "Unchanged") expect(text).toMatch(/[+~−→]/);
  }
  const rows = page.locator(".row");
  const rowTexts = await rows.allTextContents();
  expect(rowTexts.length).toBeGreaterThan(5);
  for (const text of rowTexts) {
    expect(text).toMatch(/[+~−→]/);
    expect(text).toMatch(/New|Changed|Removed|Renamed/);
  }
  await page.goto(reviewUrl("diff"));
  const breaking = page.locator('g.map-node[aria-label^="src/cart.tsx"]');
  await expect(breaking).toHaveAttribute("aria-label", "src/cart.tsx, Breaking, Changed");
  await expect(breaking).toContainText("⚠");
  await expect(page.locator(".row", { hasText: "CartRow" })).toContainText("⚠ ~");
  await expect(page.locator(".row", { hasText: "CartRow" })).toContainText("Breaking");
  await page.goto(reviewUrl("map"));
  await select(page, "cart.ts");
  const lines = codePane(page).locator(".diff-added, .diff-removed");
  const signs = await lines.locator(".diff-sign").allTextContents();
  expect(signs.toSorted()).toEqual(["+Added", "−Removed"]);
});
