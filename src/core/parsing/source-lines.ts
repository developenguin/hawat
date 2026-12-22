// Line numbers of offsets in a text, and ranges without their trailing whitespace: a parser may end
// an implicitly closed element or an unclosed rule on the line break before the next construct.
export function sourceLines(text: string) {
  const newlines = [...text.matchAll(/\n/g)].map((match) => match.index);
  const lineAt = (offset: number) => {
    let low = 0;
    let high = newlines.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((newlines[middle] ?? 0) < offset) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  };
  const trimmed = (start: number, end: number) => {
    let last = end;
    while (last > start && /\s/.test(text.charAt(last - 1))) last -= 1;
    return { startLine: lineAt(start), endLine: lineAt(last), text: text.slice(start, last) };
  };
  return { lineAt, trimmed };
}
