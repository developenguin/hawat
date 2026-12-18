const string = String.raw`("(?:[^"\\]|\\.)*")`;
const comments = new RegExp(`${string}|//[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$)`, "g");
const trailingCommas = new RegExp(`${string}|,(?=\\s*[\\]}])`, "g");

// JSON with comments and trailing commas, as tsconfig.json allows. Undefined when it still isn't
// JSON after cleaning.
export function parseJsonc(text: string): unknown {
  const uncommented = text.replace(/^\uFEFF/, "").replace(comments, (_match, kept) => kept ?? " ");
  try {
    return JSON.parse(uncommented.replace(trailingCommas, (_match, kept) => kept ?? ""));
  } catch {
    return undefined;
  }
}
