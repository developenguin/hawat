import { expect, type Locator, type Page } from "@playwright/test";
import { reviewUrl, test } from "./reviews.ts";

const openDescription = (page: Page) => page.getByRole("button", { name: /^Description/ }).click();

test("Intent first: title and description, formatted, loading nothing", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("data:")) requests.push(request.url());
  });
  let dialogs = 0;
  page.on("dialog", () => (dialogs += 1));
  await page.goto(reviewUrl("described"));
  await openDescription(page);
  const description = page.getByRole("region", { name: "Description" });
  await expect(description.getByRole("heading", { name: "Why" })).toBeVisible();
  await expect(description.locator("strong")).toHaveText("currency");
  await expect(description).not.toContainText("secret note");
  await expect(description).not.toContainText("hidden");
  await expect(description).toContainText("The note.");
  await expect(description).not.toContainText("#user-content");
  await expect(description).toContainText("<script>alert(1)</script>");
  await expect(description).toContainText("a diagram");
  await expect(description.locator("img, script")).toHaveCount(0);
  await expect(description.getByRole("link")).toHaveCount(1);
  await expect(description.getByRole("link", { name: "docs" })).toHaveAttribute("target", "_blank");
  await expect(description).toContainText("relative (docs/x.md)");
  await expect(description).toContainText("evil (javascript:alert(1))");
  await page.waitForLoadState("networkidle");
  // Firefox doesn't report the file itself.
  expect(requests.filter((url) => url !== reviewUrl("described"))).toEqual([]);
  expect(dialogs).toBe(0);
});

const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;

test("The title, the summary and an opened description come before the lists", async ({ page }) => {
  await page.goto(reviewUrl("described"));
  await openDescription(page);
  const order = await Promise.all(
    [
      page.getByRole("heading", { level: 1 }),
      page.getByText(/breaking change/),
      page.getByRole("region", { name: "Description" }),
      page.getByRole("navigation", { name: "Contracts and files" }),
    ].map(top),
  );
  expect(order).toEqual(order.toSorted((first, second) => first - second));
  await page.goto(reviewUrl("range"));
  expect(await top(page.getByText(/breaking change/))).toBeLessThan(
    await top(page.getByRole("navigation", { name: "Contracts and files" })),
  );
});

test("A description opens on request and scrolls, with the summary in view", async ({ page }) => {
  await page.goto(reviewUrl("described"));
  const description = page.getByRole("region", { name: "Description" });
  await expect(description).toHaveCount(0);
  await openDescription(page);
  const last = description.getByText("The last line.");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(page.getByText(/breaking change/)).toBeInViewport();
  await openDescription(page);
  await expect(description).toHaveCount(0);
});

test("No intent for a range: the risk summary comes first", async ({ page }) => {
  await page.goto(reviewUrl("range"));
  await expect(page.getByRole("region", { name: "Description" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Description/ })).toHaveCount(0);
  await expect(page.getByText("1 breaking change")).toBeVisible();
  await expect(page.getByText("0 with consumers not changed")).toBeVisible();
});

test("No breaking changes", async ({ page }) => {
  await page.goto(reviewUrl("bodyOnly"));
  await expect(page.getByText("No breaking changes")).toBeVisible();
});
