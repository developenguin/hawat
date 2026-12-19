import { expect, test } from "vitest";
import { compare } from "./fixtures.ts";

const reasons = (base: string, head: string) =>
  compare(base, head).map(({ kind, name, breakingReasons }) => [kind, name, ...breakingReasons]);

test("interface and object type rules", () => {
  expect(
    reasons(
      "export interface I<T> extends B { a: number; b?: string; c(): void; d: 1 }\nexport type O = { x: number; y?: number };",
      "export interface I<T> extends B { a: string; b: string; d: 1 }\nexport type O = { x: number; y: number; z: 1 };",
    ),
  ).toEqual([
    ["interface", "I", "member a type changed", "member b now required", "member c removed"],
    ["type", "O", "member y now required"],
  ]);
});

test("a non-object type breaks when its text changes", () => {
  expect(reasons("export type U = 'a' | 'b';", "export type U = 'a';")).toEqual([
    ["type", "U", "type changed"],
  ]);
  expect(compare("export type U = 'a';", "export type U = 'a'; // x")).toEqual([]);
});

test("call and construct signatures and unannotated returns", () => {
  expect(
    compare("", "export interface I { (a: number): void; new (b: string): I; f(): void }")[0]
      ?.after,
  ).toBe(["interface I", "(a: number): void", "f(): void", "new(b: string): I"].join("\n"));
  expect(reasons("export interface I { f(): void }", "export interface I { f() }")).toEqual([
    ["interface", "I"],
  ]);
  expect(
    reasons(
      "export interface I { f(a: number): void }",
      "export interface I { f(a: string): void }",
    ),
  ).toEqual([["interface", "I", "member f type changed"]]);
});

test("interface declarations of one name merge", () => {
  expect(
    reasons(
      "export interface I { a: 1 }\nexport interface I { b: 1 }",
      "export interface I { a: 1 }",
    ),
  ).toEqual([["interface", "I", "member b removed"]]);
});

test("changing between object and non-object types, or type parameters, is breaking", () => {
  expect(reasons("export type T = string;", "export type T = { a: string };")).toEqual([
    ["type", "T", "type changed"],
  ]);
  expect(reasons("export type T = { a: string };", "export type T = string;")).toEqual([
    ["type", "T", "type changed"],
  ]);
  expect(reasons("export type T<A> = A[];", "export type T<A, B> = A[];")).toEqual([
    ["type", "T", "type changed"],
  ]);
});
