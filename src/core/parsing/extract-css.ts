import type { ModuleReference } from "./extract-imports.ts";
import { type CssNode, parse, walk } from "css-tree";
import { contractAt, rememberContract } from "./contract-parts.ts";
import type { ExtractedContract } from "./extract-contracts.ts";
import { type ExtractedEntity, rememberEntity } from "./extract-entities.ts";
import { sourceLines } from "./source-lines.ts";

const collapse = (text: string) => text.replaceAll(/\s+/g, " ").trim();
const keyframesName = /^(?:-[a-z]+-)?keyframes$/i;

const childrenOf = (node: CssNode | null | undefined): CssNode[] =>
  node && "children" in node ? (node.children?.toArray() ?? []) : [];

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
  const positions = sourceLines(text);
  const range = (node: CssNode) =>
    node.loc ? positions.trimmed(node.loc.start.offset, node.loc.end.offset) : undefined;
  const source = (node: CssNode | null | undefined) =>
    node?.loc ? text.slice(node.loc.start.offset, node.loc.end.offset) : "";
  const entity = (kind: "rule" | "keyframes", name: string, node: CssNode) => {
    const lines = range(node);
    if (lines !== undefined) rememberEntity(entities, { kind, name, ...lines });
  };
  const contract = (kind: ExtractedContract["kind"], name: string, node: CssNode) => {
    const lines = range(node);
    if (lines !== undefined) {
      rememberContract(contracts, contractAt(kind, name, name, lines.startLine, lines.endLine));
    }
  };
  // css-tree keeps a nested rule that does not start with `&` as raw text, together with the
  // declarations after it; parsed again as a stylesheet it gives the rules.
  const expand = (nodes: CssNode[]) =>
    nodes.flatMap((node) => {
      if (node.type !== "Raw" || !node.loc) return [node];
      const { start, end } = node.loc;
      const parsed = parse(text.slice(start.offset, end.offset), {
        positions: true,
        offset: start.offset,
      });
      return childrenOf(parsed).filter(
        (found) =>
          found.type !== "Rule" || text.charAt(found.block?.loc?.start.offset ?? -1) === "{",
      );
    });
  const visit = (nodes: CssNode[], context: string) => {
    for (const node of expand(nodes)) {
      if (node.type === "Rule") {
        const name = collapse(`${context} ${source(node.prelude)}`);
        entity("rule", name, node);
        if (node.prelude) {
          walk(node.prelude, {
            enter(token: CssNode) {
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
            enter(declaration: CssNode) {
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
          const name =
            identifier?.type === "Identifier" || identifier?.type === "String"
              ? identifier.type === "Identifier"
                ? identifier.name
                : identifier.value
              : undefined;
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

// `@import "x"` and `@import url(x)`, in source order.
export function cssImports(text: string): ModuleReference[] {
  return childrenOf(parse(text, { positions: true })).flatMap((node) => {
    if (node.type !== "Atrule" || node.name?.toLowerCase() !== "import") return [];
    const target = childrenOf(node.prelude)[0];
    const value = target?.type === "String" || target?.type === "Url" ? target.value : undefined;
    if (value === undefined || value === "" || !node.loc) return [];
    const lines = { startLine: node.loc.start.line, endLine: node.loc.end.line };
    return [{ specifier: value, lines, names: [], passedOn: [] }];
  });
}
