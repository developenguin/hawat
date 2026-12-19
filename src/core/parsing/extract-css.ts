import type { Node } from "web-tree-sitter";
import { contractOf } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import type { ExtractedEntity } from "./extract-entities.ts";

const collapse = (text: string) => text.replaceAll(/\s+/g, " ").trim();

// Rules named by their selector text, prefixed by the at-rules around them (`@media (…) .a`), and
// `@keyframes`; contracts are the class and id tokens of selectors, declared custom properties and
// keyframes names. Duplicates merge into one spanning first start to last end.
export function analyseCss(root: Node): {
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
  const entity = (kind: "rule" | "keyframes", name: string, node: Node) => {
    const next: ExtractedEntity = {
      kind,
      name,
      startLine: node.startPosition.row + 1,
      endLine: node.endPosition.row + 1,
      text: node.text,
    };
    const key = `${kind}\0${name}`;
    const earlier = entities.get(key);
    entities.set(
      key,
      earlier === undefined
        ? next
        : {
            ...earlier,
            endLine: Math.max(earlier.endLine, next.endLine),
            text: `${earlier.text}\n${next.text}`,
          },
    );
  };
  const visit = (nodes: readonly Node[], prefix: string) => {
    for (const node of nodes) {
      if (node.type === "keyframes_statement") {
        const name = node.namedChildren.find((child) => child.type === "keyframes_name")?.text;
        if (name !== undefined) {
          entity("keyframes", name, node);
          remember(contractOf("css-keyframes", name, name, node));
        }
      } else if (node.type === "rule_set") {
        const selectors = node.namedChildren.find((child) => child.type === "selectors");
        if (selectors === undefined) continue;
        entity("rule", collapse(`${prefix} ${selectors.text}`), node);
        for (const token of selectors.descendantsOfType(["class_name", "id_name"])) {
          const kind =
            token.type === "id_name"
              ? "css-id"
              : token.parent?.type === "class_selector"
                ? "css-class"
                : undefined;
          if (kind === undefined) continue;
          const name = `${kind === "css-id" ? "#" : "."}${token.text}`;
          remember(contractOf(kind, name, name, node));
        }
        for (const declaration of node.descendantsOfType("declaration")) {
          const property = declaration.namedChildren[0];
          if (property?.type === "property_name" && property.text.startsWith("--")) {
            remember(contractOf("css-custom-property", property.text, property.text, declaration));
          }
        }
        const nested = node.namedChildren.find((child) => child.type === "block");
        if (nested !== undefined)
          visit(
            nested.namedChildren.filter((child) => child.type !== "declaration"),
            prefix,
          );
      } else {
        const block = node.namedChildren.find((child) => child.type === "block");
        if (block === undefined || node.type === "import_statement") continue;
        const prelude = collapse(node.text.slice(0, block.startIndex - node.startIndex));
        visit(block.namedChildren, collapse(`${prefix} ${prelude}`));
      }
    }
  };
  visit(root.namedChildren, "");
  return { entities: [...entities.values()], contracts: [...contracts.values()] };
}

// `@import "x"` and `@import url(x)`, in source order, each once.
export function cssImports(root: Node): string[] {
  const found = root.descendantsOfType("import_statement").flatMap((statement) => {
    const target = statement.namedChildren[0];
    const value =
      target?.type === "string_value"
        ? target.namedChildren[0]?.text
        : target?.type === "call_expression"
          ? urlValue(target)
          : undefined;
    return value === undefined || value === "" ? [] : [value];
  });
  return [...new Set(found)];
}

function urlValue(call: Node): string | undefined {
  const argument = call.namedChildren.find((child) => child.type === "arguments")?.namedChildren[0];
  return argument?.type === "string_value" ? argument.namedChildren[0]?.text : argument?.text;
}
