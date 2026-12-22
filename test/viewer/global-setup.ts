import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, firefox } from "@playwright/test";
import { buildViewer } from "../../scripts/prepare-viewer.ts";
import { type CommandRunner, runCommand } from "../../src/core/git/command-runner.ts";
import { embeddedModel, runCliWith } from "../cli/run-cli.ts";
import {
  buildFixtureRepository,
  git,
  removeTemporaryDirectories,
} from "../fixtures/fixture-repository.ts";

export type ReviewFixture = { path: string; base: string; head: string; fingerprint: string };
export type Manifest = Record<"pr" | "range" | "local", ReviewFixture>;

const pullRequestTitle = "Move cart pricing to currency-aware API";

function fakeGh(base: string, head: string): CommandRunner {
  return async (request) => {
    if (request.command !== "gh") return runCommand(request);
    const pullRequest = {
      number: 42,
      title: pullRequestTitle,
      url: "https://github.com/acme/shop/pull/42",
      state: "OPEN",
      baseRefName: "master",
      headRefName: "feature",
      baseRefOid: base,
      headRefOid: head,
      mergeCommit: null,
    };
    return { exitCode: 0, stdout: Buffer.from(JSON.stringify(pullRequest)), stderr: "" };
  };
}

// The viewer is built first, so no test meets a stale bundle; the reviews come from the CLI.
export default async function setup() {
  for (const browser of [chromium, firefox]) {
    if (!existsSync(browser.executablePath())) {
      throw new Error("Playwright's browsers aren't installed. Run pnpm test:setup.");
    }
  }
  await buildViewer();
  const output = mkdtempSync(join(tmpdir(), "hawat-viewer-"));
  const repository = buildFixtureRepository([
    { files: { "src/cart/pricing.ts": "export const price = (n: number) => n;\n" } },
    {
      branch: "feature",
      files: {
        "src/cart/pricing.ts": "export const price = (n: number, currency: string) => n;\n",
        "src/cart/cart.tsx": "export const Cart = () => null;\n",
      },
    },
  ]);
  git(repository, "remote", "add", "origin", "https://github.com/acme/shop.git");
  const base = git(repository, "rev-parse", "master").trim();
  const head = git(repository, "rev-parse", "feature").trim();

  const keep = async (name: keyof Manifest, directory: string, ...args: string[]) => {
    const runner = name === "pr" ? fakeGh(base, head) : runCommand;
    const { exitCode, output: written, error } = await runCliWith(runner, directory, ...args);
    if (exitCode !== 0) throw new Error(`hawat ${args.join(" ")} failed: ${error}`);
    const source = written.trimEnd();
    const model = embeddedModel(source);
    const path = join(output, `${name}.html`);
    copyFileSync(source, path);
    return {
      path,
      base: model.target.base.sha,
      head: "sha" in model.target.head ? model.target.head.sha : "",
      fingerprint: model.fingerprint,
    };
  };

  const manifest: Manifest = {
    pr: await keep("pr", repository, "42"),
    range: await keep("range", repository, "master..feature"),
    local: await keep("local", localRepository()),
  };
  writeFileSync(join(output, "manifest.json"), JSON.stringify(manifest));
  process.env["HAWAT_VIEWER_REVIEWS"] = output;

  return () => {
    removeTemporaryDirectories();
    rmSync(output, { recursive: true, force: true });
  };
}

function localRepository() {
  const directory = buildFixtureRepository([
    { files: { "src/cart/pricing.ts": "export const price = (n: number) => n;\n" } },
  ]);
  writeFileSync(
    join(directory, "src/cart/pricing.ts"),
    "export const price = (n: number) => n * 2;\n",
  );
  return directory;
}
