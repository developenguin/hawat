import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import {
  createTemporaryDirectory,
  removeTemporaryDirectories,
} from "../../../test/fixtures/fixture-repository.ts";
import { computeBuildHash } from "./build-hash.ts";

afterAll(removeTemporaryDirectories);

function project(files: Record<string, string>): string {
  const root = createTemporaryDirectory();
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

test("depends on the paths and bytes of src/ and dist/viewer/ only", () => {
  const root = project({ "src/a.ts": "a", "src/b/c.ts": "c", "dist/viewer/index.js": "v", x: "1" });
  const hash = computeBuildHash(root);
  expect(hash).toMatch(/^[0-9a-f]{12}$/);

  writeFileSync(join(root, "x"), "2");
  expect(computeBuildHash(root)).toBe(hash);

  writeFileSync(join(root, "src/a.ts"), "changed");
  expect(computeBuildHash(root)).not.toBe(hash);
});

test("a renamed file changes the hash, and so does a missing viewer bundle", () => {
  const files = { "src/a.ts": "a", "dist/viewer/index.js": "v" };
  const original = computeBuildHash(project(files));
  expect(computeBuildHash(project({ "src/b.ts": "a", "dist/viewer/index.js": "v" }))).not.toBe(
    original,
  );
  expect(computeBuildHash(project({ "src/a.ts": "a" }))).not.toBe(original);
});

test("doesn't depend on creation order", () => {
  const first = project({ "src/a.ts": "a", "src/b.ts": "b" });
  const second = project({ "src/b.ts": "b", "src/a.ts": "a" });
  expect(computeBuildHash(first)).toBe(computeBuildHash(second));
});
