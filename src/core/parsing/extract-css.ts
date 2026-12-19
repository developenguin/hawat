import { type CssNode, parse, walk } from "css-tree";
import { contractAt, rememberContract } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import { type ExtractedEntity, rememberEntity } from "./extract-entities.ts";

const collapse = (text: string) => text.replaceAll(/\s+/g, " ").trim();
const keyframesName = /^(?:-[a-z]+-)?keyframes$/i;

const childrenOf = (node: CssNode | null | undefined): CssNode[] => node?.children?.toArray() ?? [];

// Rules named by their selector text, prefixed by the at-rules and rules around them
// (`@media (…) .a`), and `@keyframes`; contracts are the class and id tokens of selectors,
// declared custom properties and keyframes names. Duplicates merge into one spanning first start
// to last end. The CSS parser recovers from every input, so no text is unparseable.
export function analyseCss(text: string): {
  entities: ExtractedEntity[];
  contracts: ExtractedContract[];
} {
  const entities = new Map<string, ExtractedEntity>();
  const contracts = new Map<string, ExtractedContract>();
  const newlines = [...text.matchAll(/\n/g)].map((match) => match.index);
  const lineAt = (offset: number) => {
    let low = 0;
    let high = newlines.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((newlines[middle] ?? 0) < offset) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  };
  const range = (node: CssNode) =>
    node.loc === null
      ? undefined
      : { startLine: lineAt(node.loc.start.offset), endLine: lineAt(node.loc.end.offset) };
  const source = (node: CssNode | null | undefined) =>
    node?.loc ? text.slice(node.loc.start.offset, node.loc.end.offset) : "";
  const entity = (kind: "rule" | "keyframes", name: string, node: CssNode) => {
    const lines = range(node);
    if (lines !== undefined) rememberEntity(entities, { kind, name, ...lines, text: source(node) });
  };
  const contract = (kind: ExtractedContract["kind"], name: string, node: CssNode) => {
    const lines = range(node);
    if (lines !== undefined) {
      rememberContract(contracts, contractAt(kind, name, name, lines.startLine, lines.endLine));
    }
  };
  const visit = (nodes: CssNode[], context: string) => {
    for (const node of nodes) {
      if (node.type === "Rule") {
        const name = collapse(`${context} ${source(node.prelude)}`);
        entity("rule", name, node);
        if (node.prelude) {
          walk(node.prelude, {
            enter(token) {
              if (token.type === "ClassSelector" && token.name !== undefined) {
                contract("css-class", `.${token.name}`, node);
              } else if (token.type === "IdSelector" && token.name !== undefined) {
                contract("css-id", `#${token.name}`, node);
              }
            },
          });
        }
        const inner = childrenOf(node.block);
        if (node.block) {
          walk(node.block, {
            enter(declaration) {
              if (declaration.type === "Declaration" && declaration.property?.startsWith("--")) {
                contract("css-custom-property", declaration.property, declaration);
              }
            },
          });
        }
        visit(
          inner.filter((child) => child.type !== "Declaration"),
          name,
        );
      } else if (node.type === "Atrule" && node.name !== undefined) {
        if (keyframesName.test(node.name)) {
          const identifier = childrenOf(node.prelude)[0];
          const name = identifier?.name ?? identifier?.value;
          if (name !== undefined) {
            entity("keyframes", name, node);
            contract("css-keyframes", name, node);
          }
        } else if (node.block?.loc && node.loc) {
          const prelude = text.slice(node.loc.start.offset, node.block.loc.start.offset);
          visit(childrenOf(node.block), collapse(`${context} ${prelude}`));
        }
      }
    }
  };
  visit(childrenOf(parse(text, { positions: true })), "");
  return { entities: [...entities.values()], contracts: [...contracts.values()] };
}

// `@import "x"` and `@import url(x)`, in source order, each once.
export function cssImports(text: string): string[] {
  const found = childrenOf(parse(text, { positions: true })).flatMap((node) => {
    if (node.type !== "Atrule" || node.name?.toLowerCase() !== "import") return [];
    const target = childrenOf(node.prelude)[0];
    const value = target?.type === "String" || target?.type === "Url" ? target.value : undefined;
    return value === undefined || value === "" ? [] : [value];
  });
  return [...new Set(found)];
}
