import type { Node } from "web-tree-sitter";
import type { EntityKind } from "../model/change-model.ts";

export type ExtractedEntity = {
  kind: EntityKind;
  name: string;
  startLine: number;
  endLine: number;
  text: string;
};

// Entities of one kind and name merge, spanning first start to last end.
export function rememberEntity(into: Map<string, ExtractedEntity>, entity: ExtractedEntity) {
  const key = `${entity.kind}\0${entity.name}`;
  const earlier = into.get(key);
  into.set(
    key,
    earlier === undefined
      ? entity
      : {
          ...earlier,
          endLine: Math.max(earlier.endLine, entity.endLine),
          text: `${earlier.text}\n${entity.text}`,
        },
  );
}

const jsxTypes = ["jsx_element", "jsx_self_closing_element", "jsx_fragment"];
const functionTypes = new Set([
  "arrow_function",
  "function_expression",
  "function",
  "generator_function",
]);
const classExpressionTypes = new Set(["class", "class_expression"]);
const wrapperNames = new Set(["memo", "forwardRef"]);

const declarationKinds: Record<string, EntityKind> = {
  function_declaration: "function",
  generator_function_declaration: "function",
  function_signature: "function",
  class_declaration: "class",
  abstract_class_declaration: "class",
  type_alias_declaration: "type",
  interface_declaration: "interface",
  enum_declaration: "enum",
};

// Top-level entities of a TS/JS file (R16), duplicates merged: overloads and merged declarations
// become one entity spanning from the first start line to the last end line.
export function extractEntities(root: Node, text: string): ExtractedEntity[] {
  const merged = new Map<string, ExtractedEntity>();
  const found = root.namedChildren.flatMap((statement) => entitiesOf(statement, text));
  // Overload signatures carry no JSX; they belong to the component their implementation is.
  const componentNames = new Set(
    found.filter((entity) => entity.kind === "component").map((entity) => entity.name),
  );
  for (const parsed of found) {
    const entity =
      parsed.kind === "function" && componentNames.has(parsed.name)
        ? { ...parsed, kind: "component" as const }
        : parsed;
    const key = `${entity.kind}\0${entity.name}`;
    const earlier = merged.get(key);
    merged.set(
      key,
      earlier === undefined
        ? entity
        : {
            ...earlier,
            endLine: Math.max(earlier.endLine, entity.endLine),
            text: `${earlier.text}\n${entity.text}`,
          },
    );
  }
  return [...merged.values()];
}

function entitiesOf(statement: Node, text: string): ExtractedEntity[] {
  const make = (kind: EntityKind, name: string, node: Node): ExtractedEntity => ({
    kind,
    name,
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
    text: text.slice(node.startIndex, node.endIndex),
  });

  let declaration: Node | null = statement;
  if (statement.type === "export_statement") {
    declaration = statement.childForFieldName("declaration");
    if (declaration === null) {
      const value = statement.childForFieldName("value");
      // `export default Foo` refers to a declaration and adds no entity.
      return value === null || value.type === "identifier"
        ? []
        : [make("default-export", "default", statement)];
    }
  }
  if (declaration?.type === "ambient_declaration")
    declaration = declaration.namedChildren[0] ?? null;
  if (declaration === null) return [];

  const declaredKind = declarationKinds[declaration.type];
  if (declaredKind !== undefined) {
    const name = declaration.childForFieldName("name")?.text;
    if (name === undefined) return [make("default-export", "default", statement)];
    const kind =
      declaredKind === "function" && isComponent(name, declaration) ? "component" : declaredKind;
    return [make(kind, name, statement)];
  }
  if (declaration.type === "lexical_declaration" || declaration.type === "variable_declaration") {
    return variableEntities(declaration, statement, make);
  }
  return [];
}

function variableEntities(
  declaration: Node,
  statement: Node,
  make: (kind: EntityKind, name: string, node: Node) => ExtractedEntity,
): ExtractedEntity[] {
  const declarators = declaration.namedChildren.filter(
    (child) => child.type === "variable_declarator",
  );
  // One declarator is described by its whole statement, several by their own text.
  return declarators.flatMap((declarator) => {
    const target = declarator.childForFieldName("name");
    const value = declarator.childForFieldName("value");
    if (target === null) return [];
    const node = declarators.length === 1 ? statement : declarator;
    return boundNames(target).map((name) => make(valueKind(name, target, value), name, node));
  });
}

function valueKind(name: string, target: Node, value: Node | null): EntityKind {
  if (value === null || target.type !== "identifier") return "variable";
  const inner = unwrap(value);
  if (functionTypes.has(inner.type)) return isComponent(name, inner) ? "component" : "function";
  if (classExpressionTypes.has(inner.type)) return "class";
  return "variable";
}

// `memo(…)` and `forwardRef(…)` around a function, also nested, count as that function.
export function unwrap(node: Node): Node {
  if (["parenthesized_expression", "as_expression", "satisfies_expression"].includes(node.type)) {
    const inner = node.namedChildren[0];
    return inner === undefined ? node : unwrap(inner);
  }
  if (node.type !== "call_expression") return node;
  const callee = node.childForFieldName("function");
  const calleeName =
    callee?.type === "member_expression"
      ? callee.childForFieldName("property")?.text
      : callee?.text;
  const argument = node.childForFieldName("arguments")?.namedChildren[0];
  return calleeName !== undefined && wrapperNames.has(calleeName) && argument !== undefined
    ? unwrap(argument)
    : node;
}

// A PascalCase name whose function contains JSX.
function isComponent(name: string, node: Node): boolean {
  return (
    /^[A-Z][A-Za-z0-9]*$/.test(name) &&
    /[a-z]/.test(name) &&
    node.descendantsOfType(jsxTypes).length > 0
  );
}

function boundNames(pattern: Node): string[] {
  switch (pattern.type) {
    case "identifier":
    case "shorthand_property_identifier_pattern":
      return [pattern.text];
    case "pair_pattern": {
      const value = pattern.childForFieldName("value");
      return value === null ? [] : boundNames(value);
    }
    case "assignment_pattern":
    case "object_assignment_pattern": {
      const left = pattern.childForFieldName("left");
      return left === null ? [] : boundNames(left);
    }
    default:
      return pattern.namedChildren.flatMap(boundNames);
  }
}
