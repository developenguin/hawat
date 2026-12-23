import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, expect, test } from "vitest";
import {
  createTemporaryDirectory,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";

afterAll(removeTemporaryDirectories);

const root = fileURLToPath(new URL("../..", import.meta.url));

// Copies what the viewer build reads into `folder`, builds it there as an install would, and
// returns the built files.
function builtIn(folder: string, nodeEnvironment: string) {
  mkdirSync(folder, { recursive: true });
  for (const name of ["src", "scripts", "vite.config.ts", "package.json", "tsconfig.json"]) {
    cpSync(join(root, name), join(folder, name), { recursive: true });
  }
  symlinkSync(join(root, "node_modules"), join(folder, "node_modules"));
  execFileSync(process.execPath, ["scripts/prepare-viewer.ts"], {
    cwd: folder,
    env: { ...process.env, NODE_ENV: nodeEnvironment },
  });
  const output = join(folder, "dist/viewer");
  return Object.fromEntries(
    readdirSync(output)
      .toSorted()
      .map((name) => [name, readFileSync(join(output, name), "utf8")]),
  );
}

test("the viewer bundle is the same wherever it is built and whatever NODE_ENV says", {
  timeout: 60_000,
}, () => {
  const first = builtIn(createTemporaryDirectory(), "production");
  const second = builtIn(
    join(createTemporaryDirectory(), "deeper/folder with space"),
    "development",
  );
  expect(Object.keys(first)).toEqual(["viewer.css", "viewer.js"]);
  expect(second).toEqual(first);
});
