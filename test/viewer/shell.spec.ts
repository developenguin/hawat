import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { expect, type Locator, type Page } from "@playwright/test";
import { reviewUrl, reviews, test } from "./reviews.ts";

// Runs `step` on each item, one after the other.
const inOrder = <T>(items: readonly T[], step: (item: T) => Promise<void>) =>
  items.reduce((done, item) => done.then(() => step(item)), Promise.resolve());

// Opens every list row, then every map node and entity row at Base and at Head, each with its code
// tabs and folded gaps, and opens the legend.
async function visitEverything(page: Page): Promise<number> {
  await page.getByRole("button", { name: "Legend" }).click();
  await page.getByRole("button", { name: "Legend" }).click();
  const tabs = page.getByRole("group", { name: "Code view" }).getByRole("button");
  const openTabs = async () => {
    const buttons = await tabs.all();
    await inOrder(buttons, async (button) => {
      if (await button.isEnabled()) await button.click();
    });
  };
  // Opening a gap moves the others, so the first is opened again until none is left.
  const gaps = async (): Promise<number> => {
    const gap = page.locator(".diff-gap button").first();
    if ((await gap.count()) === 0) return 0;
    await gap.click();
    return 1 + (await gaps());
  };
  // Selecting centres the map, which can push other nodes out of sight; Fit brings them back.
  let opened = 0;
  const visit = async (targets: Locator) => {
    await inOrder(await targets.all(), async (target) => {
      await page.getByRole("button", { name: "Fit" }).click();
      await target.click();
      opened += await gaps();
      await openTabs();
    });
  };
  await visit(page.locator(".row-select"));
  await inOrder(["Base", "Head"], async (name) => {
    await page.getByRole("group", { name: "State" }).getByRole("button", { name }).click();
    await visit(page.locator(".map-node-header"));
    await visit(page.locator(".map-entity"));
  });
  return opened;
}

test("Opens offline elsewhere: every view and drill-down makes no request but the review file", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith("data:")) requests.push(request.url());
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let gapsOpened = 0;
  await inOrder(["pr", "map", "diff", "rich"] as const, async (name) => {
    await page.goto(reviewUrl(name));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    gapsOpened += await visitEverything(page);
    await page.waitForLoadState("networkidle");
    expect(requests.filter((url) => url !== reviewUrl(name))).toEqual([]);
    requests.length = 0;
  });
  expect(gapsOpened).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("PR header", async ({ page }) => {
  const { base, head, fingerprint } = reviews.pr;
  await page.goto(reviewUrl("pr"));
  const link = page.getByRole("link", { name: /#42 Move cart pricing/ });
  await expect(link).toHaveAttribute("href", "https://github.com/acme/shop/pull/42");
  const header = page.getByRole("banner");
  await expect(header.getByText(base.slice(0, 7))).toBeVisible();
  await expect(header.getByText(head.slice(0, 7))).toBeVisible();
  await expect(header.getByText(fingerprint)).toBeVisible();
});

test("Short SHAs and branch names", async ({ page }) => {
  const { base, head } = reviews.range;
  await page.goto(reviewUrl("range"));
  const header = page.getByRole("banner");
  await Promise.all(
    (
      [
        ["master", base],
        ["feature", head],
      ] as const
    ).map(async ([label, sha]) => {
      const revision = header.locator(".revision", { hasText: label });
      await expect(revision).toContainText(sha.slice(0, 7));
      await expect(revision).toHaveAttribute("title", sha);
    }),
  );
});

const legendTexts: [string, string][] = [
  ["Breaking", "A contract other code may depend on was removed or changed incompatibly."],
  ["New", "Added in this change."],
  ["Changed", "Exists on both sides and differs."],
  ["Removed", "Deleted in this change."],
  ["Renamed", "Moved or renamed with identical content."],
  ["Unchanged", "Not changed, shown because it imports or is imported by a changed file."],
  [
    "Local · uncommitted work",
    "Includes uncommitted work. Others can't reproduce this review from commit SHAs.",
  ],
  ["Fingerprint", "Reviews with the same fingerprint have identical content."],
];

test("Markers explained", async ({ page }) => {
  await page.goto(reviewUrl("range"));
  await expect(page.getByRole("region", { name: "Legend" })).toHaveCount(0);
  const button = page.getByRole("button", { name: "Legend" });
  await button.click();
  const legend = page.getByRole("region", { name: "Legend" });
  await Promise.all(
    legendTexts.map(async ([label, meaning]) => {
      const row = legend.locator(".legend-row", {
        has: page.getByText(label, { exact: true }),
      });
      await expect(row).toHaveText(
        new RegExp(`${label}.*${meaning.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
      );
    }),
  );
  await page.keyboard.press("Escape");
  await expect(legend).toHaveCount(0);
  await expect(button).toHaveAttribute("aria-expanded", "false");
});

test("Local review is marked", async ({ page }) => {
  await page.goto(reviewUrl("local"));
  await expect(page.getByRole("banner").getByText("◐ Local · uncommitted work")).toBeVisible();
  await expect(page.getByRole("banner").getByText("working tree")).toBeVisible();
  await page.goto(reviewUrl("range"));
  await expect(page.getByText("Local · uncommitted work")).toHaveCount(0);
});

test("the palette follows the colour scheme and the font is inlined", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(reviewUrl("range"));
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(await background()).toBe("rgb(255, 255, 255)");
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await background()).toBe("rgb(31, 31, 31)");
  const loaded = await page.evaluate(
    async () => (await document.fonts.load('700 16px "JetBrains Mono"')).length,
  );
  expect(loaded).toBe(1);
});

const unopenable = "This review can't be opened";

// The data is gzip in base64: a stray character breaks the base64, changed ones break the gzip.
// Each case names the browser's own reason, which the page shows.
const damages = [
  ["text", /(id="hawat-model">.{100})/, "$1!", /InvalidCharacterError/],
  ["compressed data", /(id="hawat-model">.{100}).{8}/, "$1AAAAAAAA", /compressed data|input data/],
] as const;

// Everything on the page: the message, the browser's reason and the line from Hawat.
const expectFailure = (page: Page, reason: RegExp) =>
  expect(page.getByRole("main")).toHaveText(
    new RegExp(
      `^${unopenable}The file may be damaged, or this browser may be too old\\.Try a current version of Chrome or Firefox, or make the review again with hawat\\..*(?:${reason.source}).*“You do not withhold information or computation lines from a Mentat\\.”Thufir Hawat, in Frank Herbert’s Dune$`,
    ),
  );

for (const [what, place, damage, reason] of damages) {
  test(`a review with damaged ${what} says it can't be opened, and why`, async ({
    page,
  }, testInfo) => {
    const damaged = testInfo.outputPath("damaged.html");
    const html = readFileSync(reviews.range.path, "utf8");
    writeFileSync(damaged, html.replace(place, damage));
    await page.goto(pathToFileURL(damaged).href);
    await expectFailure(page, reason);
  });
}

test("a browser that can't unpack the data says the review can't be opened", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(globalThis, "DecompressionStream"));
  await page.goto(reviewUrl("range"));
  await expectFailure(page, /DecompressionStream/);
});

test("a review whose address can't be changed still works", async ({ page }) => {
  await page.addInitScript(() => {
    history.replaceState = () => {
      throw new DOMException("refused", "SecurityError");
    };
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(reviewUrl("rich"));
  await page.getByRole("button", { name: "logo.png", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "logo.png", exact: true })).toHaveAttribute(
    "aria-current",
    "true",
  );
  expect(errors).toEqual([]);
});
