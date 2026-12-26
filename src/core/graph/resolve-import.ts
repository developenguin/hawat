import { posix } from "node:path";
import { nameFromText } from "../git/file-names.ts";
import type { ResolutionOptions } from "./tsconfig.ts";

const extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"];
const scriptExtension = /\.(?:js|mjs|cjs)$/;

// A module path to a file in the snapshot: the exact path, a TypeScript source for a .js
// specifier, the path plus an extension, then an index file.
export function resolveFile(candidate: string, files: ReadonlySet<string>): string | undefined {
  const sources = scriptExtension.test(candidate)
    ? [".ts", ".tsx"].map((extension) => candidate.replace(scriptExtension, extension))
    : [];
  return [
    candidate,
    ...sources,
    ...extensions.map((extension) => `${candidate}${extension}`),
    ...extensions.map((extension) => posix.join(candidate, `index${extension}`)),
  ].find((path) => files.has(path));
}

// The file a specifier names, looked up in the snapshot's own file list; undefined for packages,
// URLs and anything unresolvable.
export function resolveImport(
  specifier: string,
  importer: string,
  files: ReadonlySet<string>,
  options: ResolutionOptions,
): string | undefined {
  if (
    specifier.startsWith("./") ||
    specifier.startsWith("../") ||
    specifier === "." ||
    specifier === ".."
  ) {
    return resolveFile(nameFromText(posix.dirname(importer), specifier), files);
  }
  if (specifier.startsWith("/") || /^[a-z][a-z0-9+.-]*:/i.test(specifier)) return undefined;
  const root = options.baseUrl ?? options.paths?.root;
  const aliased =
    options.paths && root !== undefined
      ? viaPaths(specifier, options.paths.patterns, root, files)
      : undefined;
  if (aliased !== undefined) return aliased;
  return options.baseUrl === undefined
    ? undefined
    : resolveFile(nameFromText(options.baseUrl, specifier), files);
}

// The longest matching pattern prefix wins; its substitutions are tried in order.
function viaPaths(
  specifier: string,
  patterns: Record<string, string[]>,
  root: string,
  files: ReadonlySet<string>,
): string | undefined {
  // An exact pattern beats any wildcard; among wildcards the longest prefix wins.
  let best: { prefix: number; targets: string[]; captured: string } | undefined;
  const exact = Object.hasOwn(patterns, specifier) ? patterns[specifier] : undefined;
  if (exact !== undefined) best = { prefix: Infinity, targets: exact, captured: "" };
  for (const [pattern, targets] of Object.entries(patterns)) {
    const star = pattern.indexOf("*");
    const captured = star === -1 ? undefined : captureWildcard(pattern, star, specifier);
    if (captured !== undefined && (best === undefined || star > best.prefix)) {
      best = { prefix: star, targets, captured };
    }
  }
  for (const target of best?.targets ?? []) {
    const found = resolveFile(nameFromText(root, target.replace("*", best?.captured ?? "")), files);
    if (found !== undefined) return found;
  }
  return undefined;
}

function captureWildcard(pattern: string, star: number, specifier: string): string | undefined {
  const [prefix, suffix] = [pattern.slice(0, star), pattern.slice(star + 1)];
  return specifier.length >= prefix.length + suffix.length &&
    specifier.startsWith(prefix) &&
    specifier.endsWith(suffix)
    ? specifier.slice(prefix.length, specifier.length - suffix.length)
    : undefined;
}

// A file an HTML or CSS file references, by path from the referencing file's folder, exact names
// only. A leading `/` means the folder too in HTML (Vite's root convention) and nothing in CSS;
// URLs and protocol-relative references name no file.
export function resolveAsset(
  specifier: string,
  importer: string,
  files: ReadonlySet<string>,
  rootedIsRelative: boolean,
): string | undefined {
  if (/^[a-z][a-z0-9+.-]*:/i.test(specifier) || specifier.startsWith("//")) return undefined;
  if (specifier.startsWith("/") && !rootedIsRelative) return undefined;
  const path = nameFromText(
    posix.dirname(importer),
    specifier.replace(/[?#].*$/, "").replace(/^\/+/, ""),
  );
  return files.has(path) ? path : undefined;
}
