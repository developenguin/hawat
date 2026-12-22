import { fileURLToPath } from "node:url";
import { build } from "vite";

export async function buildViewer() {
  await build({
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    root: fileURLToPath(new URL("../src/viewer", import.meta.url)),
    logLevel: "warn",
  });
}

if (import.meta.main) await buildViewer();
