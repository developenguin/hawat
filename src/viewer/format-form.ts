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
export function formatForm(form: string): string {
  if (form.length <= short) return form;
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
