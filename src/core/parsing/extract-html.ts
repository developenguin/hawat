import type { Node } from "web-tree-sitter";
import { contractOf } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import type { ExtractedEntity } from "./extract-entities.ts";

const fieldTags = new Set(["input", "select", "textarea"]);

// Elements with an `id` (entities, `html-id` contracts) and the `name` of form fields
// (`html-field-name`); duplicates merge into one spanning first start to last end.
export function analyseHtml(root: Node): {
  entities: ExtractedEntity[];
  contracts: ExtractedContract[];
} {
  const entities = new Map<string, ExtractedEntity>();
  const contracts = new Map<string, ExtractedContract>();
  const remember = (contract: ExtractedContract) => {
    const key = `${contract.kind}\0${contract.name}`;
    const earlier = contracts.get(key);
    contracts.set(
      key,
      earlier === undefined
        ? contract
        : { ...earlier, endLine: Math.max(earlier.endLine, contract.endLine) },
    );
  };
  for (const element of root.descendantsOfType(["element", "script_element", "style_element"])) {
    const tag = startTag(element);
    if (tag === undefined) continue;
    const id = attribute(tag, "id");
    if (id !== undefined && id !== "") {
      const name = `#${id}`;
      const next: ExtractedEntity = {
        kind: "element",
        name,
        startLine: element.startPosition.row + 1,
        endLine: element.endPosition.row + 1,
        text: element.text,
      };
      const earlier = entities.get(name);
      entities.set(
        name,
        earlier === undefined
          ? next
          : {
              ...earlier,
              endLine: Math.max(earlier.endLine, next.endLine),
              text: `${earlier.text}\n${next.text}`,
            },
      );
      remember(contractOf("html-id", name, name, element));
    }
    const field = attribute(tag, "name");
    if (field !== undefined && field !== "" && fieldTags.has(tagName(tag))) {
      const name = `[name=${field}]`;
      remember(contractOf("html-field-name", name, name, element));
    }
  }
  return { entities: [...entities.values()], contracts: [...contracts.values()] };
}

// `<script src>` and `<link href>`, in source order, each once.
export function htmlImports(root: Node): string[] {
  const found = root
    .descendantsOfType(["element", "script_element", "style_element"])
    .flatMap((element) => {
      const tag = startTag(element);
      if (tag === undefined) return [];
      const name = tagName(tag);
      const value =
        name === "script"
          ? attribute(tag, "src")
          : name === "link"
            ? attribute(tag, "href")
            : undefined;
      return value === undefined || value === "" ? [] : [value];
    });
  return [...new Set(found)];
}

const startTag = (element: Node): Node | undefined =>
  element.namedChildren.find(
    (child) => child.type === "start_tag" || child.type === "self_closing_tag",
  );

const tagName = (tag: Node): string =>
  (tag.namedChildren.find((child) => child.type === "tag_name")?.text ?? "").toLowerCase();

function attribute(tag: Node, name: string): string | undefined {
  for (const candidate of tag.namedChildren.filter((child) => child.type === "attribute")) {
    if (candidate.namedChildren[0]?.text.toLowerCase() !== name) continue;
    const value = candidate.namedChildren[1];
    if (value === undefined) return "";
    return value.type === "quoted_attribute_value"
      ? (value.namedChildren[0]?.text ?? "")
      : value.text;
  }
  return undefined;
}
