import { expect, type Page } from "@playwright/test";
import { reviewUrl, test } from "./reviews.ts";

const width = async (page: Page, child: number) =>
  (await page.locator(`.panes > :nth-child(${child})`).boundingBox())?.width ?? 0;

test("dragging the borders resizes the panes and stops at the minimum widths", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
  const border = page.getByRole("button", { name: /Resize the contracts and files pane/ });
  const box = await border.boundingBox();
  if (box === null) throw new Error("border not drawn");
  const y = box.y + 200;
  await page.mouse.move(box.x, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, y);
  await page.mouse.up();
  expect(Math.abs((await width(page, 1)) - (box.x + 120))).toBeLessThan(3);

  await page.mouse.move(box.x + 120, y);
  await page.mouse.down();
  await page.mouse.move(10, y);
  await page.mouse.up();
  expect(await width(page, 1)).toBe(220);

  const right = page.getByRole("button", { name: /Resize the code pane/ });
  const rightBox = await right.boundingBox();
  if (rightBox === null) throw new Error("border not drawn");
  await page.mouse.move(rightBox.x, y);
  await page.mouse.down();
  await page.mouse.move(1390, y);
  await page.mouse.up();
  expect(await width(page, 3)).toBe(320);
  expect(await width(page, 2)).toBeGreaterThanOrEqual(360);
});

test("the arrow keys move a focused border", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
  const before = await width(page, 1);
  await page.getByRole("button", { name: /Resize the contracts and files pane/ }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  expect(Math.abs((await width(page, 1)) - (before + 32))).toBeLessThan(2);
});

test("a narrow window stacks the code pane under the map and hides the borders", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto(reviewUrl("map"));
  await expect(page.getByRole("button", { name: /Resize the code pane/ })).toBeHidden();
  const [map, code] = await Promise.all([
    page.locator(".panes > :nth-child(2)").boundingBox(),
    page.locator(".panes > :nth-child(3)").boundingBox(),
  ]);
  expect((code?.y ?? 0) >= (map?.y ?? 0) + (map?.height ?? 0) - 1).toBe(true);
});

test("shrinking the window after a drag keeps every pane at its minimum", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
  const border = page.getByRole("button", { name: /Resize the contracts and files pane/ });
  const box = await border.boundingBox();
  if (box === null) throw new Error("border not drawn");
  await page.mouse.move(box.x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 300, box.y + 200);
  await page.mouse.up();
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect.poll(() => width(page, 2)).toBeGreaterThanOrEqual(359);
  expect(await width(page, 3)).toBeGreaterThanOrEqual(319);
  expect(await width(page, 1)).toBeGreaterThanOrEqual(219);
});

test("dragged widths come back when the window grows again", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
  const border = page.getByRole("button", { name: /Resize the contracts and files pane/ });
  const box = await border.boundingBox();
  if (box === null) throw new Error("border not drawn");
  await page.mouse.move(box.x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x + 200, box.y + 200);
  await page.mouse.up();
  const dragged = await width(page, 1);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.setViewportSize({ width: 1400, height: 800 });
  await expect.poll(() => width(page, 1)).toBeCloseTo(dragged, 0);
});

test("moving one border in a shrunken window keeps the other pane's dragged width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto(reviewUrl("map"));
  const right = page.getByRole("button", { name: /Resize the code pane/ });
  const box = await right.boundingBox();
  if (box === null) throw new Error("border not drawn");
  await page.mouse.move(box.x, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x - 250, box.y + 200);
  await page.mouse.up();
  const dragged = await width(page, 3);
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.getByRole("button", { name: /Resize the contracts and files pane/ }).focus();
  await page.keyboard.press("ArrowLeft");
  await page.setViewportSize({ width: 1400, height: 800 });
  await expect.poll(() => width(page, 3)).toBeCloseTo(dragged, 0);
});
