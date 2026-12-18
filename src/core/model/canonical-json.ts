import { createHash } from "node:crypto";
import { compareUtf8 } from "../sorting.ts";

// Object keys in UTF-8 byte order, no whitespace; arrays keep their order. Undefined properties
// are left out, as JSON.stringify does.
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const members = Object.entries(value)
      .filter(([, member]) => member !== undefined)
      .toSorted(([first], [second]) => compareUtf8(first, second))
      .map(([key, member]) => `${JSON.stringify(key)}:${canonicalJson(member)}`);
    return `{${members.join(",")}}`;
  }
  return JSON.stringify(value);
}

export function shortHash(content: string | Uint8Array): string {
  return createHash("sha256").update(content).digest("hex").slice(0, 12);
}
