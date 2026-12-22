import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import {
  buildFixtureRepository,
  createTemporaryDirectory,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";
import { runCli } from "./run-cli.ts";

afterAll(removeTemporaryDirectories);

const component =
  "export function Row({ id }: { id: string }) {\n  return <li>{id}</li>;\n}\nexport const total = 1;\n";
const base = {
  "src/Row.tsx": component,
  "src/price.ts": 'import { total } from "./Row.tsx";\nexport const price = total;\n',
  "src/style.css": ".row { color: red; }\n",
  "src/page.html": '<div id="main"><input name="q"></div>\n',
  "notes/Ünïcode.md": "# café\n",
  "windows.txt": "one\r\ntwo\r\n",
  "pnpm-lock.yaml": "a: 1\n",
};
const head = {
  "src/Row.tsx": component
    .replace("{ id }", "{ id, label }")
    .replace("string }", "string; label: string }"),
  "src/style.css": ".row { color: blue; }\n.new { margin: 0; }\n",
  "src/page.html": '<div id="main"><input name="q"><button id="go"></button></div>\n',
  "windows.txt": "one\r\ntwo\r\nthree\r\n",
  "pnpm-lock.yaml": "a: 1\nb: 2\n",
  "src/added.ts": "export const added = 1;\n",
};

// The same history built with the files written in the opposite order. A commit's identity comes
// from its tree, parents and fixed dates, so both repositories hold the same commits.
const reversed = (files: Record<string, string>) =>
  Object.fromEntries(Object.entries(files).toReversed());

const repository = (order: (files: Record<string, string>) => Record<string, string>) =>
  buildFixtureRepository([{ files: order(base) }, { branch: "feature", files: order(head) }]);

// Runs the CLI with some environment variables changed and returns the review file's bytes.
async function reviewWith(directory: string, environment: Record<string, string> = {}) {
  const saved = Object.fromEntries(
    Object.keys(environment).map((name) => [name, process.env[name]]),
  );
  Object.assign(process.env, environment);
  try {
    const { output } = await runCli(directory, "master..feature");
    return readFileSync(output.trimEnd());
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

describe("The review file doesn't depend on the machine", () => {
  const original = repository((files) => files);
  const emptyHome = mkdtempSync(join(tmpdir(), "hawat-home-"));
  const baseline = reviewWith(original);

  test("a different time zone and language", async () => {
    const changed = await reviewWith(original, {
      TZ: "Pacific/Kiritimati",
      LANG: "tr_TR.UTF-8",
      LC_ALL: "tr_TR.UTF-8",
    });
    expect(changed).toEqual(await baseline);
  });

  test("a different folder to work in", async () => {
    const clone = createTemporaryDirectory();
    git(clone, "clone", "--quiet", original, ".");
    git(clone, "branch", "--quiet", "master", "origin/master");
    expect(await reviewWith(clone)).toEqual(await baseline);
  });

  test("line-ending conversion turned on in a clone", async () => {
    const clone = createTemporaryDirectory();
    git(clone, "-c", "core.autocrlf=true", "clone", "--quiet", original, ".");
    git(clone, "branch", "--quiet", "master", "origin/master");
    git(clone, "config", "core.autocrlf", "true");
    expect(await reviewWith(clone)).toEqual(await baseline);
  });

  test("an empty home folder", async () => {
    const changed = await reviewWith(original, { HOME: emptyHome, XDG_CONFIG_HOME: emptyHome });
    expect(changed).toEqual(await baseline);
  });

  test("files written in the opposite order", async () => {
    expect(await reviewWith(repository(reversed))).toEqual(await baseline);
  });
});
