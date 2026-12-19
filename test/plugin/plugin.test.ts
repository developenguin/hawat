import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const root = fileURLToPath(new URL("../..", import.meta.url));
const readJson = (path: string): Record<string, unknown> => {
  const parsed: unknown = JSON.parse(readFileSync(join(root, path), "utf8"));
  if (typeof parsed !== "object" || parsed === null) throw new Error(`${path} is not an object`);
  return Object.fromEntries(Object.entries(parsed));
};
const skill = readFileSync(join(root, "plugin/skills/hawat/SKILL.md"), "utf8");
const [, frontmatter = "", body = ""] = skill.split(/^---\n/m);
const field = (name: string) => new RegExp(`^${name}: (.*)$`, "m").exec(frontmatter)?.[1];

describe("the Claude Code plugin", () => {
  test("its version is the package version", () => {
    expect(readJson("plugin/.claude-plugin/plugin.json")["version"]).toBe(
      readJson("package.json")["version"],
    );
    expect(readJson("plugin/.claude-plugin/plugin.json")["name"]).toBe("hawat");
  });

  test("the marketplace lists the plugin at a folder that holds its manifest", () => {
    const marketplace = readJson(".claude-plugin/marketplace.json");
    expect(marketplace["name"]).toBe("hawat");
    expect(marketplace["plugins"]).toMatchObject([{ name: "hawat", source: "./plugin" }]);
    expect(existsSync(join(root, "plugin/.claude-plugin/plugin.json"))).toBe(true);
  });

  test("the skill is named hawat and may run only the hawat command", () => {
    expect(field("name")).toBe("hawat");
    expect(field("description")).toMatch(/Hawat review/);
    expect(field("allowed-tools")).toBe("Bash(hawat:*)");
  });

  test("the skill maps requests to the CLI's targets and clean, and never passes --no-open", () => {
    for (const command of [
      "`hawat 42`",
      "`hawat https://github.com/<owner>/<repo>/pull/42`",
      "`hawat <rev>..<rev>`",
      "`hawat <rev>...<rev>`",
      "`hawat`",
      "`hawat clean`",
    ]) {
      expect(body).toContain(command);
    }
    expect(body).toContain("Do not pass `--no-open`");
    expect(body).toContain("Any other exit code");
    expect(body).toContain("Couldn't open a browser");
    expect(body).toContain("$ARGUMENTS");
    expect(body).toContain("pnpm link --global");
  });
});
