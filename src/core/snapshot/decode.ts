const binarySniffLength = 8000;
const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

// Text as every later stage sees it, or undefined for a binary file: git's rule (a NUL byte
// early on) plus anything that isn't valid UTF-8.
export function decodeText(bytes: Uint8Array): string | undefined {
  if (bytes.subarray(0, binarySniffLength).includes(0)) return undefined;
  let text: string;
  try {
    text = utf8.decode(bytes);
  } catch {
    return undefined;
  }
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

export function countLines(text: string): number {
  if (text === "") return 0;
  return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
}
