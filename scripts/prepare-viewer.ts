import { fileURLToPath } from "node:url";
import { build } from "vite";

export async function buildViewer() {
  // Any other value (a user's shell, a test runner) gives a larger bundle that embeds the folder
  // it was built in, and every review file carries the bundle.
  const saved = process.env["NODE_ENV"];
  process.env["NODE_ENV"] = "production";
  try {
    await build({
      configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
      root: fileURLToPath(new URL("../src/viewer", import.meta.url)),
      logLevel: "warn",
    });
  } finally {
    if (saved === undefined) delete process.env["NODE_ENV"];
    else process.env["NODE_ENV"] = saved;
  }
}

if (import.meta.main) await buildViewer();
