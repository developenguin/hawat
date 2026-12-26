import { posix } from "node:path";
import { nameFromText } from "../git/file-names.ts";
import { parseJsonc } from "./jsonc.ts";

// A tsconfig.json or jsconfig.json reduced to what import resolution needs. Paths are repository
// paths.
export type ProjectConfig = {
  path: string;
  // Repository path `paths` substitutions resolve from: `baseUrl`, else the declaring config's folder.
  baseUrl?: string;
  paths?: { patterns: Record<string, string[]>; root: string };
  files?: string[];
  include?: string[];
  references: string[];
  extends: string[];
};

const configNames = ["tsconfig.json", "jsconfig.json"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const strings = (value: unknown) =>
  Array.isArray(value) ? value.filter((item) => typeof item === "string") : undefined;

// Undefined when the text isn't a JSON object: such a config contributes no aliases.
export function parseConfig(path: string, text: string): ProjectConfig | undefined {
  const json = parseJsonc(text);
  if (!isRecord(json)) return undefined;
  const folder = posix.dirname(path);
  const options = isRecord(json["compilerOptions"]) ? json["compilerOptions"] : {};
  const extended = json["extends"];
  const references = Array.isArray(json["references"]) ? json["references"] : [];
  const patterns = isRecord(options["paths"]) ? options["paths"] : undefined;
  const files = strings(json["files"]);
  const include = strings(json["include"]);
  return {
    path,
    ...(typeof options["baseUrl"] === "string" && {
      baseUrl: nameFromText(folder, options["baseUrl"]),
    }),
    ...(patterns && {
      paths: {
        patterns: Object.fromEntries(
          Object.entries(patterns).map(([pattern, targets]) => [pattern, strings(targets) ?? []]),
        ),
        root: folder,
      },
    }),
    ...(files && { files: files.map((file) => nameFromText(folder, file)) }),
    ...(include && { include: include.map((pattern) => nameFromText(folder, pattern)) }),
    references: references.flatMap((reference) =>
      isRecord(reference) && typeof reference["path"] === "string"
        ? [referenceTarget(nameFromText(folder, reference["path"]))]
        : [],
    ),
    extends: (typeof extended === "string" ? [extended] : (strings(extended) ?? []))
      .filter((target) => target.startsWith("./") || target.startsWith("../"))
      .map((target) => nameFromText(folder, target.endsWith(".json") ? target : `${target}.json`)),
  };
}

const referenceTarget = (path: string) =>
  path.endsWith(".json") ? path : posix.join(path, "tsconfig.json");

export type ResolutionOptions = { baseUrl?: string; paths?: NonNullable<ProjectConfig["paths"]> };

// `extends` applies in order; later ones and the config itself override `baseUrl` and `paths`.
export function resolutionOptions(
  config: ProjectConfig,
  configs: ReadonlyMap<string, ProjectConfig>,
  seen: readonly string[] = [],
): ResolutionOptions {
  const inherited = seen.includes(config.path)
    ? {}
    : config.extends.reduce<ResolutionOptions>((merged, path) => {
        const parent = configs.get(path);
        return parent
          ? { ...merged, ...resolutionOptions(parent, configs, [...seen, config.path]) }
          : merged;
      }, {});
  return {
    ...inherited,
    ...(config.baseUrl !== undefined && { baseUrl: config.baseUrl }),
    ...(config.paths && { paths: config.paths }),
  };
}

// The config that applies to a file: the nearest tsconfig.json or jsconfig.json above it (tsconfig
// wins in one folder); when that one lists `references` and doesn't cover the file, the first
// referenced config that does.
export function configFor(
  file: string,
  allFiles: ReadonlySet<string>,
  configs: ReadonlyMap<string, ProjectConfig>,
): ProjectConfig | undefined {
  for (let folder = posix.dirname(file); ; folder = posix.dirname(folder)) {
    const nearest = configNames
      .map((name) => posix.join(folder, name))
      .find((path) => allFiles.has(path));
    if (nearest !== undefined) {
      const config = configs.get(nearest);
      if (config === undefined) return undefined;
      if (covers(config, file)) return config;
      const referenced = config.references.flatMap((path) => configs.get(path) ?? []);
      return referenced.find((reference) => covers(reference, file)) ?? config;
    }
    if (folder === ".") return undefined;
  }
}

// Without `files` and `include` a config covers everything.
function covers(config: ProjectConfig, file: string): boolean {
  if (config.files === undefined && config.include === undefined) return true;
  return (
    config.files?.includes(file) === true ||
    (config.include ?? []).some((pattern) => matchesGlob(pattern, file))
  );
}

// `*` matches within a folder, `**` across folders, `?` one character, and a pattern also covers
// everything below the folder it names. Matched segment by segment (the pattern comes from the
// repository under review, so no backtracking regex).
export function matchesGlob(pattern: string, file: string): boolean {
  const [patternSegments, fileSegments] = [pattern.split("/"), file.split("/")];
  const memo = new Map<number, boolean>();
  const match = (patternAt: number, fileAt: number): boolean => {
    if (patternAt === patternSegments.length) return true;
    const key = patternAt * (fileSegments.length + 1) + fileAt;
    const known = memo.get(key);
    if (known !== undefined) return known;
    const segment = patternSegments[patternAt] ?? "";
    const result =
      segment === "**"
        ? match(patternAt + 1, fileAt) ||
          (fileAt < fileSegments.length && match(patternAt, fileAt + 1))
        : fileAt < fileSegments.length &&
          matchesSegment(segment, fileSegments[fileAt] ?? "") &&
          match(patternAt + 1, fileAt + 1);
    memo.set(key, result);
    return result;
  };
  return match(0, 0);
}

// `*` and `?` inside one path segment; linear backtracking to the last star.
function matchesSegment(pattern: string, text: string): boolean {
  let [patternAt, textAt, starAt, resumeAt] = [0, 0, -1, 0];
  while (textAt < text.length) {
    if (pattern[patternAt] === "*") {
      [starAt, resumeAt] = [patternAt, textAt];
      patternAt += 1;
    } else if (pattern[patternAt] === "?" || pattern[patternAt] === text[textAt]) {
      patternAt += 1;
      textAt += 1;
    } else if (starAt !== -1) {
      resumeAt += 1;
      [patternAt, textAt] = [starAt + 1, resumeAt];
    } else {
      return false;
    }
  }
  return pattern.slice(patternAt).replaceAll("*", "") === "";
}
