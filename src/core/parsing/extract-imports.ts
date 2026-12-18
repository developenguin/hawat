import type { Node } from "web-tree-sitter";

// Module specifiers a TS/JS file names with a literal string (R14): `import … from`,
// `export … from`, `import x = require()`, `import()` and `require()`; first-seen order.
export function extractImports(root: Node): string[] {
  const specifiers = new Set<string>();
  const nodeTypes = ["import_statement", "export_statement", "call_expression"];
  for (const node of root.descendantsOfType(nodeTypes)) {
    const literal = node.type === "call_expression" ? callArgument(node) : sourceOf(node);
    if (literal?.type === "string") specifiers.add(literal.text.slice(1, -1));
  }
  return [...specifiers];
}

function sourceOf(node: Node): Node | null {
  return (
    node.childForFieldName("source") ??
    node.descendantsOfType("import_require_clause")[0]?.childForFieldName("source") ??
    null
  );
}

function callArgument(call: Node): Node | undefined {
  const callee = call.childForFieldName("function");
  const isModuleCall =
    callee?.type === "import" || (callee?.type === "identifier" && callee.text === "require");
  return isModuleCall ? call.childForFieldName("arguments")?.namedChildren[0] : undefined;
}
