import { type DefaultTreeAdapterMap, parse } from "parse5";
import { contractAt, rememberContract } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import { type ExtractedEntity, rememberEntity } from "./extract-entities.ts";

type Element = DefaultTreeAdapterMap["element"];
type ParentNode = DefaultTreeAdapterMap["parentNode"];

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
  for (const element of elementsOf(text)) {
    const location = element.sourceCodeLocation;
    if (location === undefined || location === null) continue;
    const { startLine, endLine } = location;
    const id = attribute(element, "id");
    if (id !== undefined && id !== "") {
      const name = `#${id}`;
      rememberEntity(entities, {
        kind: "element",
        name,
        startLine,
        endLine,
        text: text.slice(location.startOffset, location.endOffset),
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

// `<script src>` and `<link href>`, in source order, each once.
export function htmlImports(text: string): string[] {
  const found = elementsOf(text).flatMap((element) => {
    const value =
      element.tagName === "script"
        ? attribute(element, "src")
        : element.tagName === "link"
          ? attribute(element, "href")
          : undefined;
    return value === undefined || value === "" ? [] : [value];
  });
  return [...new Set(found)];
}

// Every element in document order, `<template>` contents included.
function elementsOf(text: string): Element[] {
  const found: Element[] = [];
  const visit = (parent: ParentNode) => {
    for (const child of parent.childNodes) {
      if (!("tagName" in child)) continue;
      found.push(child);
      visit(child);
      if ("content" in child) visit(child.content);
    }
  };
  visit(parse(text, { sourceCodeLocationInfo: true }));
  return found;
}

const attribute = (element: Element, name: string): string | undefined =>
  element.attrs.find((candidate) => candidate.name === name)?.value;
