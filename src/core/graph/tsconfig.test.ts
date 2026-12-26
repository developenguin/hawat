import { expect, test } from "vitest";
import {
  configFor,
  matchesGlob,
  parseConfig,
  type ProjectConfig,
  resolutionOptions,
} from "./tsconfig.ts";

function required(config: ProjectConfig | undefined): ProjectConfig {
  if (config === undefined) throw new Error("config missing");
  return config;
}

function configsOf(texts: Record<string, string>) {
  const configs = new Map<string, ProjectConfig>();
  for (const [path, text] of Object.entries(texts)) {
    const config = parseConfig(path, text);
    if (config) configs.set(path, config);
  }
  return { configs, files: new Set(Object.keys(texts)) };
}

test("the nearest config above a file applies, tsconfig before jsconfig", () => {
  const { configs, files } = configsOf({
    "tsconfig.json": "{}",
    "web/jsconfig.json": "{}",
    "web/app/tsconfig.json": "{}",
    "web/app/jsconfig.json": "{}",
  });
  expect(configFor("web/app/a.ts", files, configs)?.path).toBe("web/app/tsconfig.json");
  expect(configFor("web/b.ts", files, configs)?.path).toBe("web/jsconfig.json");
  expect(configFor("c.ts", files, configs)?.path).toBe("tsconfig.json");
});

test("no config above a file", () => {
  expect(configFor("a.ts", new Set(), new Map())).toBeUndefined();
});

test("extends applies in order and the config itself wins; non-relative extends are ignored", () => {
  const { configs } = configsOf({
    "base.json": '{"compilerOptions": {"baseUrl": "src", "paths": {"@/*": ["*"]}}}',
    "other.json": '{"compilerOptions": {"paths": {"~/*": ["lib/*"]}}}',
    "app/tsconfig.json":
      '{"extends": ["../base.json", "../other", "@org/config"], "compilerOptions": {"baseUrl": "."}}',
  });
  const options = resolutionOptions(required(configs.get("app/tsconfig.json")), configs);
  expect(options.baseUrl).toBe("app");
  expect(options.paths).toEqual({ patterns: { "~/*": ["lib/*"] }, root: "." });
});

test("an extends cycle terminates", () => {
  const { configs } = configsOf({
    "a.json": '{"extends": "./b.json"}',
    "b.json": '{"extends": "./a.json"}',
  });
  expect(resolutionOptions(required(configs.get("a.json")), configs)).toEqual({});
});

test("a solution config hands files it doesn't cover to the first referencing config that does", () => {
  const { configs, files } = configsOf({
    "tsconfig.json":
      '{"files": [], "references": [{"path": "./app"}, {"path": "./tsconfig.node.json"}]}',
    "app/tsconfig.json": '{"include": ["src", "types/*.d.ts"]}',
    "tsconfig.node.json": '{"include": ["vite.config.ts", "tools/**/*.ts"]}',
  });
  expect(configFor("app/src/deep/a.ts", files, configs)?.path).toBe("app/tsconfig.json");
  expect(configFor("tools/x/y.ts", files, configs)?.path).toBe("tsconfig.node.json");
  expect(configFor("vite.config.ts", files, configs)?.path).toBe("tsconfig.node.json");
  expect(configFor("elsewhere.ts", files, configs)?.path).toBe("tsconfig.json");
});

test("a config without files and include covers everything and ignores its references", () => {
  const { configs, files } = configsOf({
    "tsconfig.json": '{"references": [{"path": "./app"}]}',
    "app/tsconfig.json": '{"include": ["src"]}',
  });
  expect(configFor("a.ts", files, configs)?.path).toBe("tsconfig.json");
});

test("a config that doesn't parse contributes no aliases", () => {
  expect(parseConfig("tsconfig.json", "{ nope")).toBeUndefined();
  expect(parseConfig("tsconfig.json", "[]")).toBeUndefined();
});

test.each([
  ["src", "src/a/b.ts", true],
  ["src", "srcs/b.ts", false],
  ["src/*", "src/a.ts", true],
  ["src/*", "src/a/b.ts", true],
  ["src/*.ts", "src/a.ts", true],
  ["src/*.ts", "src/a.js", false],
  ["**/*.test.ts", "a/b/c.test.ts", true],
  ["**/*.test.ts", "c.test.ts", true],
  ["src/**/gen", "src/a/b/gen/x.ts", true],
  ["src/?.ts", "src/a.ts", true],
  ["src/?.ts", "src/ab.ts", false],
])("include %s against %s is %s", (pattern, file, expected) => {
  expect(matchesGlob(pattern, file)).toBe(expected);
});

test("a hostile pattern doesn't backtrack", () => {
  const started = Date.now();
  expect(matchesGlob(`${"a*".repeat(40)}z`, "a".repeat(200))).toBe(false);
  expect(matchesGlob(`${"**/".repeat(40)}z`, "a/".repeat(100))).toBe(false);
  expect(Date.now() - started).toBeLessThan(1000);
});

test("a nearest config that doesn't parse stops the walk", () => {
  const files = new Set(["tsconfig.json", "app/tsconfig.json"]);
  const configs = new Map<string, ProjectConfig>([
    ["tsconfig.json", required(parseConfig("tsconfig.json", "{}"))],
  ]);
  expect(configFor("app/a.ts", files, configs)).toBeUndefined();
});

test("entries in an unreadable folder stay in that folder, and mean real names", () => {
  const literal = "\\\\xE9";
  const json = {
    compilerOptions: { baseUrl: "\\xE9" },
    files: ["a.ts", "\\xE9.ts"],
    include: ["\\xE9/*"],
    extends: "./\\xE9",
    references: [{ path: "./\\xE9" }],
  };
  const config = required(parseConfig("\\xE9/tsconfig.json", JSON.stringify(json)));
  expect(config).toMatchObject({
    baseUrl: `\\xE9/${literal}`,
    files: ["\\xE9/a.ts", `\\xE9/${literal}.ts`],
    include: [`\\xE9/${literal}/*`],
    extends: [`\\xE9/${literal}.json`],
    references: [`\\xE9/${literal}/tsconfig.json`],
  });
});
