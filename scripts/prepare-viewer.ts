import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const target = new URL("dist/viewer/", root);
mkdirSync(fileURLToPath(target), { recursive: true });
for (const name of ["viewer.js", "viewer.css"]) {
  cpSync(
    fileURLToPath(new URL(`src/viewer-placeholder/${name}`, root)),
    fileURLToPath(new URL(name, target)),
  );
}
