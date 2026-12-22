const encoder = new TextEncoder();

// Byte order of the UTF-8 encoding, like the model's sorts.
export function compareUtf8(first: string, second: string): number {
  const [a, b] = [encoder.encode(first), encoder.encode(second)];
  for (let index = 0; index < Math.min(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return a.length - b.length;
}
