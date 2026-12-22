export type SyntaxCategory =
  "keyword" | "string" | "comment" | "type" | "function" | "number" | "punctuation";
export type Segment = { text: string; category?: SyntaxCategory };

// Tree-sitter capture names such as `keyword.control` or `function.method` start with one of these.
const categoryOfName = new Map<string, SyntaxCategory>(
  (
    [
      ["keyword", ["keyword", "conditional", "repeat", "include", "exception", "storageclass"]],
      ["string", ["string", "character", "escape"]],
      ["comment", ["comment"]],
      ["type", ["type", "constructor", "tag", "attribute"]],
      ["function", ["function", "method"]],
      ["number", ["number", "boolean", "constant"]],
      ["punctuation", ["punctuation", "operator", "delimiter"]],
    ] satisfies [SyntaxCategory, string[]][]
  ).flatMap(([category, names]) => names.map((name) => [name, category] as const)),
);

export function syntaxCategory(capture: string): SyntaxCategory | undefined {
  return categoryOfName.get(capture.split(".")[0] ?? "");
}

// Where each line of the text starts, as an offset into the text.
export function lineStarts(text: string): number[] {
  const starts = [0];
  for (let at = text.indexOf("\n"); at !== -1; at = text.indexOf("\n", at + 1)) {
    starts.push(at + 1);
  }
  return starts;
}

// The index of the first highlight (the highlights list holds triples of start, end and
// capture) that starts at or after `offset`.
function firstStartingAt(highlights: readonly number[], offset: number): number {
  let low = 0;
  let high = highlights.length / 3;
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((highlights[middle * 3] ?? 0) < offset) low = middle + 1;
    else high = middle;
  }
  return low;
}

// Cuts one line (1-based) into pieces, each with the category of the highlight covering it.
// A highlight may start on an earlier line, as a comment or a template string does.
export function highlightLine(
  text: string,
  starts: readonly number[],
  line: number,
  highlights: readonly number[],
  captures: readonly string[],
): Segment[] {
  const start = starts[line - 1];
  if (start === undefined || text === "") return [{ text }];
  const end = start + text.length;
  const segments: Segment[] = [];
  let position = start;
  const cutTo = (to: number, capture: string | undefined) => {
    if (to <= position) return;
    const category = capture === undefined ? undefined : syntaxCategory(capture);
    const piece = { text: text.slice(position - start, to - start) };
    segments.push(category === undefined ? piece : { ...piece, category });
    position = to;
  };
  const first = firstStartingAt(highlights, start);
  let index = first > 0 && (highlights[(first - 1) * 3 + 1] ?? 0) > start ? first - 1 : first;
  for (; index * 3 < highlights.length; index += 1) {
    const from = Math.max(highlights[index * 3] ?? 0, start);
    if (from >= end) break;
    cutTo(from, undefined);
    cutTo(Math.min(highlights[index * 3 + 1] ?? 0, end), captures[highlights[index * 3 + 2] ?? -1]);
  }
  cutTo(end, undefined);
  return segments;
}
