import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { reviews, reviewUrl } from "./reviews.ts";

const contractsPane = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Contracts" });

test("Breaking change listed first", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  const headings = await page.getByRole("heading", { level: 3 }).allTextContents();
  expect(headings).toEqual(["⚠ Breaking · 3", "Other changes · 2"]);
  const breaking = page.getByRole("region", { name: "⚠ Breaking" }).locator(".row");
  const removed = breaking.filter({ hasText: "formatPrice" });
  await expect(removed).toContainText("⚠ −");
  await expect(removed).toContainText("function · Breaking · Removed");
  await expect(breaking.filter({ hasText: "CartRow" })).toContainText(
    "component · Breaking · Changed",
  );
  const other = page.getByRole("region", { name: "Other changes" });
  const added = other.locator(".row", { hasText: "formatCurrency" });
  await expect(added).toContainText("+");
  await expect(added).toContainText("function · New");
  await expect(other.getByRole("heading", { name: "src/cart/pricing.ts" })).toBeVisible();
});

test("No contract changes", async ({ page }) => {
  await page.goto(reviewUrl("bodyOnly"));
  await expect(page.getByRole("heading", { name: "Contracts · 0" })).toBeVisible();
  await expect(page.getByText("No contracts changed")).toBeVisible();
  await expect(contractsPane(page).locator(".row")).toHaveCount(0);
});

test("Lockfile not inlined: listed with its counts, no content", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  const row = page.locator(".row", { hasText: "pnpm-lock.yaml" });
  await expect(row).toContainText("+812 −40");
  await expect(row).toContainText("Changed");
  await expect(row).toContainText("Content not included in the review");
  expect(readFileSync(reviews.rich.path, "utf8")).not.toContain("head-811");
});

test("Binary file: listed as changed without content", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  const row = page.locator(".row", { hasText: "logo.png" });
  await expect(row).toContainText("Changed");
  await expect(row).toContainText("Content not included in the review");
});

test("the files list shows every status with a symbol and a label, folders with counts", async ({
  page,
}) => {
  await page.goto(reviewUrl("rich"));
  const files = page.getByRole("region", { name: /^Files/ });
  await expect(files.getByRole("heading", { level: 2 })).toHaveText("Files · 7");
  const expected: [string, string, string][] = [
    ["added.ts", "+", "New"],
    ["legacy.ts", "−", "Removed"],
    ["pricing.ts", "~", "Changed"],
  ];
  await Promise.all(
    expected.map(async ([name, symbol, label]) => {
      const row = files.locator(".row", { hasText: name });
      await expect(row).toContainText(symbol);
      await expect(row).toContainText(label);
    }),
  );
  await expect(files.locator("summary", { hasText: "src/" }).first()).toContainText("5");
  await expect(files.locator("summary", { hasText: "cart/" })).toContainText("2");
  await expect(files.getByText("Couldn't be parsed; shown as text")).toBeVisible();
});
