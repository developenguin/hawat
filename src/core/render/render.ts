import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { canonicalJson } from "../model/canonical-json.ts";
import type { ChangeModel } from "../model/change-model.ts";
import { problems } from "../problems.ts";

export type Bundle = { css: string; js: string };

// A checkout that converts line endings must not change the review's bytes.
const template = readFileSync(new URL("template.html", import.meta.url), "utf8").replaceAll(
  "\r\n",
  "\n",
);

// The viewer bundle built by `pnpm install`.
export function loadBundle(hawatRoot: string): Bundle {
  const folder = join(hawatRoot, "dist", "viewer");
  const files = ["viewer.css", "viewer.js"].map((name) => join(folder, name));
  if (!files.every((file) => existsSync(file))) throw problems.viewerNotBuilt();
  const [css, js] = files.map((file) => readFileSync(file, "utf8"));
  return { css: css ?? "", js: js ?? "" };
}

// Fills the template with the bundle and the model. Nothing in either can end the element that
// holds it: the model is gzip in base64, `</script` and `</style` are escaped in the bundle and
// `<!--` in its script. Node builds may compress the same model into different bytes; what it
// unpacks to is the same (ADR 0014).
export function render(model: ChangeModel, bundle: Bundle): string {
  const values: Record<string, string> = {
    css: bundle.css.replaceAll(/<\/style/gi, "<\\/style"),
    model: gzipSync(canonicalJson(model)).toString("base64"),
    js: bundle.js.replaceAll(/<\/script/gi, "<\\/script").replaceAll("<!--", "\\x3C!--"),
  };
  return template.replaceAll(
    /\{\{(css|model|js)\}\}/g,
    (_match, name: string) => values[name] ?? "",
  );
}
