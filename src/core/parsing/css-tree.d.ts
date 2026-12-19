declare module "css-tree" {
  type Location = { start: { offset: number }; end: { offset: number } };
  // One shape for every node type; only the fields the extractors read are declared.
  export type CssNode = {
    type: string;
    loc: Location | null;
    name?: string;
    value?: string;
    property?: string;
    prelude?: CssNode | null;
    block?: CssNode | null;
    children?: { toArray(): CssNode[] } | null;
  };
  export function parse(text: string, options: { positions: boolean; offset?: number }): CssNode;
  export function walk(ast: CssNode, options: { enter(node: CssNode): void }): void;
}
