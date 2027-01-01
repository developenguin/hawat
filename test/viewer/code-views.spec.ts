import { expect, type Page } from "@playwright/test";
import { mapUrl, openMap, openReview, reviewUrl, test, showCode } from "./reviews.ts";

const codePane = (page: Page) => page.getByRole("region", { name: "Detail", exact: true });
const tab = (page: Page, name: string) =>
  codePane(page).getByRole("group", { name: "Code view" }).getByRole("button", { name });
const list = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("From contract to code: selecting opens the Diff tab, and the other tabs show the whole file", async ({
  page,
}) => {
  await page.goto(reviewUrl("diff"));
  await list(page, "CartRow").click();
  await showCode(page);
  await expect(tab(page, "Diff")).toHaveAttribute("aria-pressed", "true");
  expect(new URL(page.url()).hash).toContain("&code=diff");

  await tab(page, "Head").click();
  const head = codePane(page).getByRole("table", { name: "src/cart.tsx at head" });
  await expect(head.locator("tr")).toHaveCount(17);
  await expect(head).toContainText("export function CartRow({ id, currency }");
  expect(new URL(page.url()).hash).toContain("&code=head");

  await tab(page, "Base").click();
  const base = codePane(page).getByRole("table", { name: "src/cart.tsx at base" });
  await expect(base).toContainText("export function CartRow({ id }");
  await expect(base).not.toContainText("currency");
});

test("the selected contract's lines are marked in the full file", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await list(page, "CartRow").click();
  await showCode(page);
  await tab(page, "Head").click();
  const marked = codePane(page).locator("tr[aria-current='true']");
  await expect(marked).toHaveCount(3);
  await expect(marked.first()).toContainText("export function CartRow");
});

test("a selection far down a long file is scrolled into view on Head and on Base", async ({
  page,
}) => {
  await page.goto(mapUrl("views"));
  await page
    .locator('g.map-node[aria-label^="src/long.ts,"] [aria-label="target, Changed"]')
    .click();
  await showCode(page);
  const checkSide = async (side: string) => {
    await tab(page, side).click();
    const first = codePane(page).locator("tr[aria-current='true']").first();
    await expect(first).toContainText("export function target");
    await expect(first).toBeInViewport();
  };
  await checkSide("Head");
  await checkSide("Base");
});

test("a file with no marked lines is shown from the top", async ({ page }) => {
  await page.goto(reviewUrl("views"));
  await page.locator("summary", { hasText: "Files ·" }).click();
  await list(page, "long.ts").click();
  await showCode(page);
  await tab(page, "Head").click();
  await expect(codePane(page).locator("tr[aria-current='true']")).toHaveCount(0);
  await expect(codePane(page).locator("tr").first()).toBeInViewport();
});

test("a new file has no Base tab and a removed file no Head tab", async ({ page }) => {
  await page.goto(reviewUrl("map"));
  await list(page, "modern.ts").click();
  await showCode(page);
  await expect(tab(page, "Base")).toBeDisabled();
  await expect(tab(page, "Head")).toBeEnabled();
  await list(page, "legacy.ts").click();
  await showCode(page);
  await expect(tab(page, "Head")).toBeDisabled();
  await expect(tab(page, "Base")).toBeEnabled();
});

test("Neighbour content: an unchanged neighbour shows its whole file at head", async ({ page }) => {
  await page.goto(mapUrl("map"));
  // The map opens zoomed in on the selection; this shows all of it.
  await page.getByRole("button", { name: "Fit all" }).click();
  await page.locator('g.map-node[aria-label^="src/checkout.ts"] .map-node-header').click();
  await showCode(page);
  await expect(tab(page, "Diff")).toBeDisabled();
  await expect(tab(page, "Base")).toBeDisabled();
  await expect(tab(page, "Diff")).toHaveAttribute("title", "Unchanged in this change");
  await expect(tab(page, "Head")).toHaveAttribute("aria-pressed", "true");
  const table = codePane(page).getByRole("table", { name: "src/checkout.ts in full" });
  await expect(table).toContainText('import { cart } from "./cart.ts";');
  await expect(table).toContainText("export const total = cart;");
});

test("a lockfile and a binary file show their status and open no tabs", async ({ page }) => {
  await page.goto(reviewUrl("rich"));
  await list(page, "pnpm-lock.yaml").click();
  await showCode(page);
  await expect(codePane(page).getByText("Content not included in the review")).toBeVisible();
  await Promise.all(["Diff", "Base", "Head"].map((name) => expect(tab(page, name)).toBeDisabled()));
});

test("a link with a tab opens that tab, and a tab that can't open falls back", async ({ page }) => {
  await page.goto(`${reviewUrl("diff")}#sel=src%2Fcart.tsx&state=head&code=base`);
  await expect(tab(page, "Base")).toHaveAttribute("aria-pressed", "true");
  await page.goto(`${reviewUrl("map")}#sel=src%2Flegacy.ts&state=base&code=head`);
  await expect(tab(page, "Diff")).toHaveAttribute("aria-pressed", "true");
});

test("changing the map state keeps the tab", async ({ page }) => {
  await page.goto(reviewUrl("diff"));
  await list(page, "cart.tsx").click();
  await showCode(page);
  await tab(page, "Head").click();
  await openMap(page);
  await page.getByRole("group", { name: "State" }).getByRole("button", { name: "Base" }).click();
  await openReview(page);
  await expect(tab(page, "Head")).toHaveAttribute("aria-pressed", "true");
});

test("the tabs stay in view while a long file is scrolled", async ({ page }) => {
  await page.goto(mapUrl("views"));
  await page
    .locator('g.map-node[aria-label^="src/long.ts,"] [aria-label="target, Changed"]')
    .click();
  await showCode(page);
  await tab(page, "Head").click();
  await expect(codePane(page).locator("tr[aria-current='true']").first()).toBeInViewport();
  await expect(tab(page, "Base")).toBeInViewport();
  const [tabs, pane] = await Promise.all([
    page.getByRole("group", { name: "Code view" }).boundingBox(),
    codePane(page).boundingBox(),
  ]);
  const header = await codePane(page).locator(".item-header").boundingBox();
  expect(header?.y).toBeCloseTo(pane?.y ?? 0, 0);
  expect(Math.abs((tabs?.y ?? 0) - (header?.y ?? 0) - (header?.height ?? 0))).toBeLessThan(1.5);
});
