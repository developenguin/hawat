import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export default function setup() {
  execFileSync(process.execPath, [
    fileURLToPath(new URL("../../scripts/prepare-viewer.ts", import.meta.url)),
  ]);
}
