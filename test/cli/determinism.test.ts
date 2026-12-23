import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, test } from "vitest";
import {
  buildFixtureRepository,
  createTemporaryDirectory,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";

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

const cli = fileURLToPath(new URL("../../src/cli/hawat.ts", import.meta.url));

// Runs the program as its own process, since Node reads the language only when it starts, and
// returns the review file's bytes.
function reviewWith(directory: string, environment: Record<string, string> = {}) {
  const output = execFileSync(process.execPath, [cli, "master..feature", "--no-open"], {
    cwd: directory,
    env: { ...process.env, ...environment },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return readFileSync(output.trimEnd().split("\n").at(-1) ?? "");
}

describe("The review file doesn't depend on the machine", { timeout: 30_000 }, () => {
  const original = repository((files) => files);
  const baseline = reviewWith(original, { TZ: "UTC", LANG: "en_US.UTF-8", LC_ALL: "en_US.UTF-8" });

  test("a different time zone and language", () => {
    const environment = {
      TZ: "Pacific/Kiritimati",
      LANG: "tr_TR.UTF-8",
      LC_ALL: "tr_TR.UTF-8",
    };
    // Guards the test itself: the variables must reach the program's language and clock.
    const seen = execFileSync(
      process.execPath,
      ["-p", "const o = Intl.DateTimeFormat().resolvedOptions(); `${o.locale} ${o.timeZone}`"],
      { env: { ...process.env, ...environment }, encoding: "utf8" },
    );
    expect(seen.trim()).toBe("tr-TR Pacific/Kiritimati");
    expect(reviewWith(original, environment)).toEqual(baseline);
  });

  test("a different folder to work in", () => {
    const clone = createTemporaryDirectory();
    git(clone, "clone", "--quiet", original, ".");
    git(clone, "branch", "--quiet", "master", "origin/master");
    expect(reviewWith(clone)).toEqual(baseline);
  });

  test("line-ending conversion turned on in a clone", () => {
    const clone = createTemporaryDirectory();
    git(clone, "-c", "core.autocrlf=true", "clone", "--quiet", original, ".");
    git(clone, "branch", "--quiet", "master", "origin/master");
    git(clone, "config", "core.autocrlf", "true");
    expect(reviewWith(clone)).toEqual(baseline);
  });

  test("an empty home folder", () => {
    const home = createTemporaryDirectory();
    expect(reviewWith(original, { HOME: home, XDG_CONFIG_HOME: home })).toEqual(baseline);
  });

  test("files written in the opposite order", () => {
    expect(reviewWith(repository(reversed))).toEqual(baseline);
  });
});
