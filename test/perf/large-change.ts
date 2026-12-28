import { buildFixtureRepository } from "../fixtures/fixture-repository.ts";

// The repository of design.md's performance fixture: 2,000 files, and a branch "feature" that
// changes 100 of them (60 changed, 20 new, 10 removed, 10 renamed, one of them the lockfile).
// A fixed seed makes it the same every time.

function seeded(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
}

type Kind = "ts" | "tsx" | "js" | "css" | "html" | "md" | "json";

const counts: [Kind, number][] = [
  ["ts", 1000],
  ["tsx", 300],
  ["js", 200],
  ["css", 150],
  ["html", 50],
  ["md", 150],
  ["json", 149],
];
const lockfile = "pnpm-lock.yaml";

const paths = counts.flatMap(([kind, count]) =>
  Array.from({ length: count }, (_, index) => `src/${kind}${index % 20}/file${index}.${kind}`),
);
const isScript = (path: string) => /\.(?:ts|tsx|js)$/.test(path);
const scripts = paths.filter(isScript);

const repeat = (count: number, line: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => line(index)).join("\n");

// About 120 lines on average. `version` 2 changes a signature and a few lines.
function contentOf(path: string, version: 1 | 2, random: (below: number) => number): string {
  const lines = 100 + random(41);
  const name = path.replace(/\W/g, "_");
  if (isScript(path)) {
    const typed = !path.endsWith(".js");
    const imports = repeat(3, (index) => {
      const target = scripts[random(scripts.length)] ?? "";
      return `import * as dependency${index} from "../../${target}";`;
    });
    const annotation = typed ? ": number" : "";
    const extra = version === 2 ? `, scale${annotation}` : "";
    const component = path.endsWith(".tsx")
      ? `export function View_${name}({ id${version === 2 ? ", label" : ""} }: { id: string${version === 2 ? "; label: string" : ""} }) {\n  return <li>{id}</li>;\n}\n`
      : "";
    // Most lines sit inside a few exported functions, as in real code.
    const functions = repeat(6, (part) => {
      const body = repeat(lines / 8, (index) => {
        const amount = index + (part === 0 && index < 3 ? version : 0);
        return `  total += value * ${amount}; // step ${index} of ${name}`;
      });
      const signature = `value${annotation}${part === 0 ? extra : ""}`;
      return `export function compute${part}_${name}(${signature}) {\n  let total = value;\n${body}\n  return total;\n}`;
    });
    return `${imports}
${component}${functions}
`;
  }
  if (path.endsWith(".css")) {
    return `${repeat(lines / 3, (index) => `.${name}-${index} {\n  margin: ${index + (index < 3 ? version : 0)}px;\n}`)}\n`;
  }
  if (path.endsWith(".html")) {
    return `<main>\n${repeat(lines, (index) => `  <div id="${name}-${index}" class="row">${index + (index < 3 ? version : 0)}</div>`)}\n</main>\n`;
  }
  if (path.endsWith(".json")) {
    return `{\n${repeat(lines, (index) => `  "key${index}": ${index + (index < 3 ? version : 0)},`)}\n  "end": true\n}\n`;
  }
  return `${repeat(lines, (index) => `Line ${index} of ${path}${index < 3 ? `, version ${version}` : ""}.`)}\n`;
}

export function largeChangeRepository(): string {
  const random = seeded(1);
  const base: Record<string, string> = {};
  for (const path of paths) base[path] = contentOf(path, 1, random);
  base[lockfile] = `${repeat(2000, (index) => `package-${index}: 1.0.0`)}\n`;

  // Every 25th file, with removals and renames mixed in, so each kind of change is spread
  // over the kinds of file.
  const picked = paths.filter((_, index) => index % 25 === 0).slice(0, 79);
  const head: Record<string, string | null> = {};
  for (const [position, path] of picked.entries()) {
    if (position % 8 === 1) head[path] = null;
    else if (position % 8 === 5) {
      head[path] = null;
      head[path.replace("src/", "src/moved/")] = base[path] ?? "";
    } else head[path] = contentOf(path, 2, random);
  }
  head[lockfile] = `${base[lockfile]}package-new: 2.0.0\n`;
  for (let index = 0; index < 20; index += 1) {
    const path = `src/added/file${index}.tsx`;
    head[path] = contentOf(path, 2, random);
  }

  return buildFixtureRepository([{ files: base }, { branch: "feature", files: head }]);
}

// A change to one file that 100 others consume through an index file, so each of them is in the review.
export function reExportedChangeRepository(): string {
  const random = seeded(2);
  const consumers = Object.fromEntries(
    Array.from({ length: 100 }, (_, index) => {
      const path = `src/consumers/consumer${index}.ts`;
      return [path, `import { shared } from "../index";\n${contentOf(path, 1, random)}`];
    }),
  );
  return buildFixtureRepository([
    {
      files: {
        ...consumers,
        "src/shared.ts": "export const shared = (value: number) => value;\n",
        "src/index.ts": 'export * from "./shared";\n',
      },
    },
    {
      branch: "feature",
      files: { "src/shared.ts": "export const shared = (value: string) => value;\n" },
    },
  ]);
}
