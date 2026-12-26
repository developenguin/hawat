import { isUtf8 } from "node:buffer";
import { posix } from "node:path";

// Repository paths are bytes. The pipeline carries them as strings that can be turned back into
// those bytes (specs/002-unreadable-file-names/interface-file-names.md).
const codeMarker = /\\x[0-9A-Fa-f]{2}/;
const codedToken = /\\\\|\\x[0-9A-F]{2}|[^\\]+|\\/g;

export function splitNul(output: Buffer): Buffer[] {
  return split(output, 0).filter((part) => part.length > 0);
}

export function nameFromBytes(path: Buffer): string {
  return split(path, "/".charCodeAt(0)).map(codeSegment).join("/");
}

export function nameToBytes(name: string): Buffer {
  return Buffer.concat(
    name.split("/").flatMap((segment, position) => {
      const bytes = codeMarker.test(segment) ? decodeSegment(segment) : Buffer.from(segment);
      return position === 0 ? [bytes] : [Buffer.from("/"), bytes];
    }),
  );
}

// A path written in a file (an import, a tsconfig entry) spells real names, so it is joined to
// the folder's real bytes before it is coded.
export function nameFromText(folder: string, text: string): string {
  const joined = posix.join(
    nameToBytes(folder).toString("latin1"),
    Buffer.from(text).toString("latin1"),
  );
  return nameFromBytes(Buffer.from(joined, "latin1"));
}

function split(bytes: Buffer, separator: number): Buffer[] {
  const parts: Buffer[] = [];
  let start = 0;
  for (let end = bytes.indexOf(separator); end !== -1; end = bytes.indexOf(separator, start)) {
    parts.push(bytes.subarray(start, end));
    start = end + 1;
  }
  parts.push(bytes.subarray(start));
  return parts;
}

function codeSegment(segment: Buffer): string {
  if (isUtf8(segment)) {
    const text = segment.toString("utf8");
    return codeMarker.test(text) ? text.replaceAll("\\", "\\\\") : text;
  }
  let coded = "";
  for (let at = 0; at < segment.length; ) {
    const character = segment.subarray(at, at + sequenceLength(segment[at] ?? 0));
    if (character.length > 0 && isUtf8(character)) {
      coded += character.toString("utf8").replace("\\", "\\\\");
      at += character.length;
    } else {
      coded += `\\x${(segment[at] ?? 0).toString(16).toUpperCase().padStart(2, "0")}`;
      at += 1;
    }
  }
  return coded;
}

// How many bytes a UTF-8 character starting with this byte takes; 0 if none can.
function sequenceLength(lead: number): number {
  if (lead < 0x80) return 1;
  if (lead < 0xc2) return 0;
  if (lead < 0xe0) return 2;
  if (lead < 0xf0) return 3;
  return lead < 0xf5 ? 4 : 0;
}

function decodeSegment(segment: string): Buffer {
  return Buffer.concat(
    (segment.match(codedToken) ?? []).map((token) => {
      if (token === "\\\\") return Buffer.from("\\");
      return token.startsWith("\\x") && token.length === 4
        ? Buffer.from(token.slice(2), "hex")
        : Buffer.from(token);
    }),
  );
}
