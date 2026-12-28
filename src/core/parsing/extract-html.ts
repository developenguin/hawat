import type { ModuleReference } from "./extract-imports.ts";
import { type DefaultTreeAdapterMap, parse } from "parse5";
import { contractAt, rememberContract } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import { type ExtractedEntity, rememberEntity } from "./extract-entities.ts";
import { sourceLines } from "./source-lines.ts";

type Element = DefaultTreeAdapterMap["element"];
type Node = DefaultTreeAdapterMap["node"];

const fieldTags = new Set(["input", "select", "textarea"]);

// Elements with an `id` (entities, `html-id` contracts) and the `name` of form fields
// (`html-field-name`); duplicates merge into one spanning first start to last end. The HTML
// parser recovers from every input, so no text is unparseable.
export function analyseHtml(text: string): {
  entities: ExtractedEntity[];
  contracts: ExtractedContract[];
} {
  const entities = new Map<string, ExtractedEntity>();
  const contracts = new Map<string, ExtractedContract>();
  const lines = sourceLines(text);
  for (const element of elementsOf(text)) {
    const location = element.sourceCodeLocation;
    if (location === undefined || location === null) continue;
    const range = lines.trimmed(location.startOffset, location.endOffset);
    const { startLine, endLine } = range;
    const id = attribute(element, "id");
    if (id !== undefined && id !== "") {
      const name = `#${id}`;
      rememberEntity(entities, {
        kind: "element",
        name,
        ...range,
      });
      rememberContract(contracts, contractAt("html-id", name, name, startLine, endLine));
    }
    const field = attribute(element, "name");
    if (field !== undefined && field !== "" && fieldTags.has(element.tagName)) {
      const name = `[name=${field}]`;
      rememberContract(contracts, contractAt("html-field-name", name, name, startLine, endLine));
    }
  }
  return { entities: [...entities.values()], contracts: [...contracts.values()] };
}

// `<script src>` and `<link href>`, in source order.
export function htmlImports(text: string): ModuleReference[] {
  return elementsOf(text).flatMap((element) => {
    const value =
      element.tagName === "script"
        ? attribute(element, "src")
        : element.tagName === "link"
          ? attribute(element, "href")
          : undefined;
    const location = element.sourceCodeLocation;
    if (value === undefined || value === "" || !location) return [];
    const lines = { startLine: location.startLine, endLine: location.endLine };
    return [{ specifier: value, lines, names: [], passedOn: [] }];
  });
}

// Every element in document order, `<template>` contents included. An explicit stack: generated
// markup can nest deeper than the call stack allows.
function elementsOf(text: string): Element[] {
  const found: Element[] = [];
  const pending: Node[] = [parse(text, { sourceCodeLocationInfo: true })];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if ("tagName" in node) found.push(node);
    if ("content" in node) pending.push(node.content);
    if ("childNodes" in node) {
      for (const child of node.childNodes.toReversed()) pending.push(child);
    }
  }
  return found;
}

const attribute = (element: Element, name: string): string | undefined =>
  element.attrs.find((candidate) => candidate.name === name)?.value;
