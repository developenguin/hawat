import type { Node } from "web-tree-sitter";
import type { Range } from "../model/change-model.ts";

// What a file takes from a module (`names`, "*" for all of it) and what it hands on to its own
// importers. `{ name: "*", as: "*" }` is `export *`; `{ name: "*", as: "ns" }` passes the module on
// as one object.
export type ModuleReference = {
  specifier: string;
  lines: Range;
  names: string[];
  passedOn: { name: string; as: string }[];
};

export type ModuleImports = { references: ModuleReference[]; commonjs: boolean };

// Module specifiers a TS/JS file names with a literal string (R14): `import … from`,
// `export … from`, `import x = require()`, `import()` and `require()`; in source order.
export function extractImports(root: Node): ModuleImports {
  const references: ModuleReference[] = [];
  const locals = new Map<string, { reference: ModuleReference; name: string }>();
  const found = root.descendantsOfType(["import_statement", "export_statement", "call_expression"]);
  for (const node of found) {
    const literal = node.type === "call_expression" ? callArgument(node) : sourceOf(node);
    if (literal?.type !== "string") continue;
    const reference: ModuleReference = {
      specifier: literal.text.slice(1, -1),
      lines: linesOf(node.type === "call_expression" ? statementOf(node) : node),
      names: [],
      passedOn: [],
    };
    if (node.type === "import_statement") readImport(node, reference, locals);
    else if (node.type === "export_statement") readExportFrom(node, reference);
    else readCall(node, reference);
    references.push(reference);
  }
  passOnImported(root, locals);
  return { references, commonjs: assignsExports(root) };
}

const linesOf = (node: Node): Range => ({
  startLine: node.startPosition.row + 1,
  endLine: node.endPosition.row + 1,
});

function statementOf(node: Node): Node {
  let current = node;
  while (current.parent && !/(?:statement|declaration|definition)$/.test(current.type)) {
    current = current.parent;
  }
  return current;
}

// A name written as a string, as in `export { a as "a-b" }`, without its quotes.
export const unquoted = (name: string) => name.replace(/^(["'])(.*)\1$/, "$2");

const specifierNames = (specifier: Node) => {
  const name = specifier.childForFieldName("name")?.text ?? "";
  const as = specifier.childForFieldName("alias")?.text ?? name;
  return { name: unquoted(name), as: unquoted(as) };
};

function readImport(
  node: Node,
  reference: ModuleReference,
  locals: Map<string, { reference: ModuleReference; name: string }>,
) {
  const take = (name: string, local: string) => {
    reference.names.push(name);
    locals.set(local, { reference, name });
  };
  const [required] = node.descendantsOfType("import_require_clause");
  if (required) {
    take("*", required.namedChildren[0]?.text ?? "");
    return;
  }
  const clause = node.namedChildren.find((child) => child.type === "import_clause");
  for (const part of clause?.namedChildren ?? []) {
    if (part.type === "identifier") take("default", part.text);
    else if (part.type === "namespace_import") take("*", part.namedChildren[0]?.text ?? "");
    else {
      for (const specifier of part.descendantsOfType("import_specifier")) {
        const { name, as } = specifierNames(specifier);
        take(name, as);
      }
    }
  }
}

function readExportFrom(node: Node, reference: ModuleReference) {
  const namespace = node.namedChildren.find((child) => child.type === "namespace_export");
  const specifiers = node.descendantsOfType("export_specifier");
  if (namespace) {
    reference.passedOn.push({ name: "*", as: namespace.namedChildren[0]?.text ?? "" });
  } else if (specifiers.length === 0) reference.passedOn.push({ name: "*", as: "*" });
  else reference.passedOn.push(...specifiers.map(specifierNames));
}

function readCall(call: Node, reference: ModuleReference) {
  const parent = call.parent;
  const assigned = exportedBy(call);
  if (assigned !== undefined) {
    reference.passedOn.push({ name: "*", as: "*" });
    // `module.exports = require()` only hands the module on; other forms also use it.
    if (assigned.id === parent?.id && parent?.childForFieldName("left")?.text === "module.exports")
      return;
  }
  // `import("./x").Name` names one export, unless it is a method of the promise.
  const property =
    parent?.type === "member_expression" && call.childForFieldName("function")?.type === "import"
      ? parent.childForFieldName("property")?.text
      : undefined;
  reference.names.push(property === undefined || promiseMethods.has(property) ? "*" : property);
}

const promiseMethods = new Set(["then", "catch", "finally"]);

// `export { a }` and `export default a` of something imported hand it on.
function passOnImported(
  root: Node,
  locals: ReadonlyMap<string, { reference: ModuleReference; name: string }>,
) {
  for (const statement of root.namedChildren) {
    if (statement.type !== "export_statement" || statement.childForFieldName("source")) continue;
    const value = statement.childForFieldName("value");
    // `export = y` makes the file's module be `y`.
    const equals = statement.children.some((child) => child.type === "=")
      ? statement.namedChildren.find((child) => child.type === "identifier")
      : undefined;
    const whole = equals && locals.get(equals.text);
    if (whole?.name === "*") {
      whole.reference.passedOn.push({ name: "*", as: "*" });
    } else if (whole) whole.reference.passedOn.push({ name: whole.name, as: "default" });
    const exported = [
      ...statement.descendantsOfType("export_specifier").map(specifierNames),
      ...(value?.type === "identifier" ? [{ name: value.text, as: "default" }] : []),
    ];
    for (const { name, as } of exported) {
      const local = locals.get(name);
      if (local) local.reference.passedOn.push({ name: local.name, as });
    }
  }
}

const exportsTarget = /^(?:module\.exports\b|exports\.)/;

// The export assignment a value lands in, not counting what a function only does when called.
function exportedBy(call: Node): Node | undefined {
  for (let node = call.parent; node; node = node.parent) {
    if (/function|class|method/.test(node.type)) return undefined;
    if (node.type === "assignment_expression") {
      return exportsTarget.test(node.childForFieldName("left")?.text ?? "") ? node : undefined;
    }
  }
  return undefined;
}

const assignsExports = (root: Node) =>
  root
    .descendantsOfType("assignment_expression")
    .some((assignment) => exportsTarget.test(assignment.childForFieldName("left")?.text ?? "")) ||
  root.namedChildren.some(
    (statement) =>
      statement.type === "export_statement" &&
      statement.children.some((child) => child.type === "="),
  );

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
