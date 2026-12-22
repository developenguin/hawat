import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Manifest } from "./global-setup.ts";

const folder = process.env["HAWAT_VIEWER_REVIEWS"] ?? "";

export const reviews: Manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
export const reviewUrl = (name: keyof Manifest) => `file://${reviews[name].path}`;
