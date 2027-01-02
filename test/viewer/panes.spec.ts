import { expect, type Page } from "@playwright/test";
import { openMap, openReview, reviewUrl, test } from "./reviews.ts";

const width = async (page: Page, child: number) =>
  (await page.locator(`.panes > :nth-child(${child})`).boundingBox())?.width ?? 0;

const border = (page: Page) =>
  page.getByRole("button", { name: /Resize the contracts and files pane/ });

async function dragTo(page: Page, x: number) {
  const box = await border(page).boundingBox();
  if (box === null) throw new Error("border not drawn");
  await page.mouse.move(box.x, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(x, box.y + 100);
  await page.mouse.up();
}

const open = async (page: Page) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
};

test("dragging the border resizes the columns and stops at the minimum widths", async ({
  page,
}) => {
  await open(page);
  await dragTo(page, 600);
  expect(Math.abs((await width(page, 1)) - 600)).toBeLessThan(3);
  await dragTo(page, 10);
  expect(await width(page, 1)).toBe(320);
  await dragTo(page, 1390);
  expect(await width(page, 2)).toBe(360);
});

test("the arrow keys move the focused border", async ({ page }) => {
  await open(page);
  const before = await width(page, 1);
  await border(page).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(Math.abs((await width(page, 1)) - (before + 32))).toBeLessThan(2);
});

test("a narrow window stacks the columns into one scrolling page", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 400 });
  await page.goto(reviewUrl("rich"));
  await expect(border(page)).toBeHidden();
  const [lists, detail] = await Promise.all([
    page.locator(".panes > :nth-child(1)").boundingBox(),
    page.locator(".panes > :nth-child(2)").boundingBox(),
  ]);
  expect((detail?.y ?? 0) >= (lists?.y ?? 0) + (lists?.height ?? 0) - 1).toBe(true);
  // The selection on load doesn't move the page; one the reader makes goes to its detail.
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole("button", { name: "logo.png", exact: true }).click();
  await expect(page.getByRole("region", { name: "Detail", exact: true })).toBeInViewport();
  await expect(page.getByText(/breaking change/).first()).not.toBeInViewport();
});

test("a dragged width survives a smaller window and the full map", async ({ page }) => {
  await open(page);
  await dragTo(page, 900);
  const dragged = await width(page, 1);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect.poll(() => width(page, 2)).toBeGreaterThanOrEqual(359);
  await openMap(page);
  await page.setViewportSize({ width: 1400, height: 800 });
  await openReview(page);
  await expect.poll(() => width(page, 1)).toBeCloseTo(dragged, 0);
});
