import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const breaking = (base: string, head: string) => compare(base, head).some((c) => c.breaking);
const fn = (type: string) => `export function f(a: ${type}) {}`;

test.each([
  ["function", fn("string"), fn("string | Buffer")],
  [
    "class method",
    "export class C { m(a: string) {} }",
    "export class C { m(a: string | Buffer) {} }",
  ],
  [
    "constructor",
    "export class C { constructor(a: string) {} }",
    "export class C { constructor(a: string | Buffer) {} }",
  ],
  ["a leading bar and reordering", fn('"a" | "b"'), fn('| "b" | "c" | "a"')],
  ["a function type put in parentheses", fn("() => void"), fn("(() => void) | null")],
  ["a function type returning a bracketed type", fn("(x: A) => (B)"), fn("((x: A) => (B)) | null")],
])("a widened %s parameter is not breaking", (_, base, head) => {
  expect(breaking(base, head)).toBe(false);
});

test.each([
  ["narrowed", fn("string | Buffer"), fn("string")],
  ["replaced", fn("string"), fn("Buffer | number")],
  ["a member that only sits inside a generic", fn("B"), fn("Array<A | B>")],
  ["a member that is only part of a function type", fn("B"), fn("(x: X) => A | B")],
  ["a member of a conditional type", fn("B"), fn("T extends U ? A : B | C")],
  ["a bar inside a string", fn('"b"'), fn('"a | b"')],
  ["a return type", "export function f(): string {}", "export function f(): string | null {}"],
  [
    "an interface member",
    "export interface I { m(a: string): void }",
    "export interface I { m(a: string | Buffer): void }",
  ],
  [
    "an interface property",
    "export interface I { a: string }",
    "export interface I { a: string | Buffer }",
  ],
])("%s stays breaking", (_, base, head) => {
  expect(breaking(base, head)).toBe(true);
});
