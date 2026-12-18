// UTF-8 byte order, as git sorts; JavaScript's default compares UTF-16 code units.
export function compareUtf8(first: string, second: string): number {
  return Buffer.compare(Buffer.from(first, "utf8"), Buffer.from(second, "utf8"));
}
