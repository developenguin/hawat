import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test as base, type Page } from "@playwright/test";
import type { Manifest } from "./global-setup.ts";

const folder = process.env["HAWAT_VIEWER_REVIEWS"] ?? "";

export const reviews: Manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
export const reviewUrl = (name: keyof Manifest) => `file://${reviews[name].path}`;

export const mapUrl = (name: keyof Manifest) => `${reviewUrl(name)}#view=map`;

export const openMap = (page: Page) => page.getByRole("button", { name: "Full map" }).click();
export const openReview = (page: Page) =>
  page.getByRole("button", { name: "Review", exact: true }).click();

export const showCode = (page: Page) =>
  page.getByRole("button", { name: "Show code", exact: true }).click();

// The page draws once its data is unpacked: `goto` returns only when it has, so no check runs
// against an empty page.
export const test = base.extend({
  page: async ({ page }, provide) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await page.getByRole("heading", { level: 1 }).waitFor();
      return response;
    };
    await provide(page);
  },
});
