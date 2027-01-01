import { diffArrays } from "diff";

// A contract form this long or shorter stays on one line.
const short = 60;
const opening = "{([<";
const closing = "})]>";
// Quoted text, and the arrow whose ">" closes nothing, are taken whole.
const token = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|=>|\s+|[^]/g;

const is = (part: string, set: string) => part.length === 1 && set.includes(part);

// Whether the bracket opened at `at` holds more than one thing.
function several(parts: string[], at: number): boolean {
  let depth = 0;
  for (const part of parts.slice(at + 1)) {
    if (is(part, opening)) depth += 1;
    else if (is(part, closing)) {
      if (depth === 0) return false;
      depth -= 1;
    } else if (part === "," && depth === 0) return true;
  }
  return false;
}

// Breaks a long contract form so that each member of an object type, and each parameter, has its
// own line (R5). It only adds line breaks and indentation.
export function formatForm(form: string, long = form.length > short): string {
  // Classes and enums arrive with their own lines.
  if (!long || form.includes("\n")) return form;
  let out = "";
  // Per open bracket: whether what it holds is broken over lines.
  const open: boolean[] = [];
  const newline = () => {
    out = `${out.trimEnd()}\n${"  ".repeat(open.filter(Boolean).length)}`;
  };
  const parts = Array.from(form.matchAll(token), ([part]) => part);
  for (const [at, part] of parts.entries()) {
    if (/^\s/.test(part)) {
      if (!out.endsWith(" ") && !out.endsWith("\n")) out += " ";
    } else if (is(part, opening)) {
      // Objects always break; a parameter list when it is the outermost and holds several.
      const breaks = part === "{" || (part === "(" && open.length === 0 && several(parts, at));
      out += part;
      open.push(breaks);
      if (breaks) newline();
    } else if (is(part, closing)) {
      if (open.pop()) newline();
      out += part;
    } else {
      out += part;
      if ((part === ";" || part === ",") && open.at(-1)) newline();
    }
  }
  // Brackets with nothing between them close up again.
  return out.replaceAll(/([{(])\n\s*([})])/g, "$1$2");
}

// A form's line without its indent and separator.
const bare = (line: string) => line.trim().replace(/[,;]$/, "");

export type FormLine = { text: string; changed: boolean };

// Both forms of a contract as lines, split alike, those the other side lacks in that place marked.
export function formLines(before: string | undefined, after: string | undefined) {
  const long = [before, after].some((form) => (form?.length ?? 0) > short);
  const split = (form: string | undefined) =>
    form === undefined ? [] : formatForm(form, long).split("\n");
  const [left, right] = [split(before), split(after)];
  const both = before !== undefined && after !== undefined;
  const changes = both ? diffArrays(left.map(bare), right.map(bare)) : [];
  const marked = (added: boolean) => {
    const lines: boolean[] = [];
    for (const change of changes) {
      if (added ? change.removed : change.added) continue;
      const changed = added ? change.added : change.removed;
      lines.push(...change.value.map(() => changed));
    }
    return (text: string, index: number): FormLine => ({ text, changed: lines[index] ?? false });
  };
  return { before: left.map(marked(false)), after: right.map(marked(true)) };
}
