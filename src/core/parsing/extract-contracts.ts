import type { Node } from "web-tree-sitter";
import type { ContractKind } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";
import { boundNames, type Field, signatureOf, type Signature, typeOf } from "./contract-parts.ts";
import { extractEndpointContracts } from "./extract-endpoint-contracts.ts";
import { unwrap } from "./extract-entities.ts";
import {
  classParts,
  componentParts,
  enumParts,
  interfaceParts,
  type TypeParts,
  typeAliasParts,
} from "./extract-type-contracts.ts";

export type { Field, Param, Signature } from "./contract-parts.ts";

export type ExtractedContract = {
  kind: ContractKind;
  name: string;
  // Normalised form (interface-change-model, "Normalised form").
  form: string;
  signatures: Signature[];
  overloaded: boolean;
  type: string | undefined;
  members: string[];
  fields: Field[];
  startLine: number;
  endLine: number;
};

type Draft = Omit<ExtractedContract, "name" | "form"> & {
  form?: string;
  exported: boolean;
  implementation?: Signature;
};

const functionNodes = new Set([
  "function_declaration",
  "generator_function_declaration",
  "function_signature",
  "arrow_function",
  "function_expression",
  "function",
  "generator_function",
]);
const wrapperNodes = new Set(["as_expression", "satisfies_expression", "parenthesized_expression"]);

// Contracts of a TS/JS file: functions, variables, objects, namespaces, re-exports, classes, types,
// interfaces, enums and components.
export function extractContracts(
  root: Node,
  text: string,
  componentNames: ReadonlySet<string>,
): ExtractedContract[] {
  const normalise = normaliser(text);
  const locals = new Map<string, Draft>();
  const imports = new Map<string, string>();
  const results: ExtractedContract[] = [];
  const reExports = new Map<string, ExtractedContract>();
  const defaults: Node[] = [];
  const assignments: Node[] = [];
  const typeDeclarations = new Map<string, Node>();

  const remember = (name: string, draft: Draft) => {
    const earlier = locals.get(name);
    if (earlier?.kind === "namespace" && draft.kind === "namespace") {
      locals.set(name, {
        ...earlier,
        exported: earlier.exported || draft.exported,
        endLine: Math.max(earlier.endLine, draft.endLine),
        members: [...new Set([...earlier.members, ...draft.members])].toSorted(compareUtf8),
      });
      return;
    }
    if (earlier?.kind === "interface" && draft.kind === "interface") {
      const fields = [
        ...new Map([...earlier.fields, ...draft.fields].map((f) => [f.name, f])).values(),
      ].toSorted((a, b) => compareUtf8(a.name, b.name));
      locals.set(name, {
        ...earlier,
        exported: earlier.exported || draft.exported,
        endLine: Math.max(earlier.endLine, draft.endLine),
        fields,
        form: [(earlier.form ?? "").split("\n")[0], ...fields.map((field) => field.line)].join(
          "\n",
        ),
      });
      return;
    }
    if (earlier === undefined || earlier.kind !== "function" || draft.kind !== "function") {
      locals.set(name, draft);
      return;
    }
    locals.set(name, {
      ...earlier,
      exported: earlier.exported || draft.exported,
      endLine: Math.max(earlier.endLine, draft.endLine),
      signatures: [...earlier.signatures, ...draft.signatures],
      overloaded: earlier.overloaded || draft.overloaded,
      ...(draft.implementation && { implementation: draft.implementation }),
    });
  };

  for (const statement of root.namedChildren) {
    const typeNode =
      statement.type === "export_statement"
        ? statement.childForFieldName("declaration")
        : statement;
    if (typeNode?.type === "interface_declaration" || typeNode?.type === "type_alias_declaration") {
      typeDeclarations.set(typeNode.childForFieldName("name")?.text ?? "", typeNode);
    }
  }

  for (const statement of root.namedChildren) {
    if (statement.type === "import_statement") collectImports(statement, imports);
    if (statement.type === "expression_statement") assignments.push(statement);
    const isExport = statement.type === "export_statement";
    const isDefault = isExport && statement.children.some((child) => child.type === "default");
    const declaration = isExport
      ? (statement.childForFieldName("declaration") ?? statement.childForFieldName("value"))
      : statement;
    if (isExport && statement.childForFieldName("source") !== null) {
      collectReExports(statement, reExports);
      continue;
    }
    if (declaration === null) continue;
    if (isDefault) {
      defaults.push(declaration);
      continue;
    }
    for (const [name, draft] of draftsOf(declaration, isExport)) remember(name, draft);
  }

  for (const statement of assignments) results.push(...commonJs(statement));
  for (const declaration of defaults) {
    const draft = defaultDraft(declaration);
    if (draft !== undefined) results.push(emit("default", draft));
  }
  for (const [name, draft] of locals) {
    if (draft.exported) results.push(emit(name, draft));
  }
  for (const statement of root.namedChildren) {
    const clause = statement.type === "export_statement" ? exportClause(statement) : undefined;
    if (clause === undefined || statement.childForFieldName("source") !== null) continue;
    for (const specifier of clause.namedChildren.filter((c) => c.type === "export_specifier")) {
      const local = specifier.childForFieldName("name")?.text ?? "";
      const exportedName = specifier.childForFieldName("alias")?.text ?? local;
      const draft = locals.get(local);
      const from = imports.get(local);
      if (draft !== undefined) results.push(emit(exportedName, draft));
      else if (from !== undefined)
        results.push(reExport(exportedName, `from "${from}"`, specifier));
    }
  }
  return [...results, ...reExports.values(), ...extractEndpointContracts(root)];

  function emit(name: string, draft: Draft): ExtractedContract {
    const signatures =
      draft.signatures.length > 0
        ? draft.signatures
        : draft.implementation
          ? [draft.implementation]
          : [];
    const form =
      draft.form ??
      (draft.kind === "function"
        ? signatures.map((signature) => signature.form).join("\n")
        : draft.kind === "variable"
          ? (draft.type ?? "unspecified")
          : draft.members.join("\n"));
    return { ...draft, name, form, signatures, overloaded: draft.signatures.length > 1 };
  }

  function collectReExports(statement: Node, into: Map<string, ExtractedContract>) {
    const specifier = statement.childForFieldName("source")?.namedChildren[0]?.text ?? "";
    const add = (name: string, form: string) => {
      const earlier = into.get(name);
      const next = reExport(name, form, statement);
      into.set(
        name,
        earlier === undefined
          ? next
          : {
              ...earlier,
              form: [...earlier.form.split("\n"), form].toSorted(compareUtf8).join("\n"),
              endLine: Math.max(earlier.endLine, next.endLine),
            },
      );
    };
    const clause = exportClause(statement);
    if (clause !== undefined) {
      for (const item of clause.namedChildren.filter((c) => c.type === "export_specifier")) {
        const name = item.childForFieldName("name")?.text ?? "";
        const alias = item.childForFieldName("alias")?.text;
        add(
          alias ?? name,
          alias === undefined ? `from "${specifier}"` : `from "${specifier}" as ${name}`,
        );
      }
      return;
    }
    const namespace = statement.namedChildren.find((c) => c.type === "namespace_export");
    if (namespace === undefined) add("*", `"${specifier}"`);
    else add(namespace.namedChildren[0]?.text ?? "*", `from "${specifier}"`);
  }

  // `module.exports = …`, `module.exports.a = …` and `exports.a = …`.
  function commonJs(statement: Node): ExtractedContract[] {
    const assignment = statement.namedChildren[0];
    const left = assignment?.childForFieldName("left");
    const right = assignment?.childForFieldName("right");
    if (assignment?.type !== "assignment_expression" || !left || !right) return [];
    if (left.text === "module.exports") {
      if (right.type !== "object") {
        const draft = defaultDraft(right);
        return draft === undefined ? [] : [emit("default", draft)];
      }
      return right.namedChildren.flatMap((member): ExtractedContract[] => {
        const key = member.childForFieldName("key") ?? member.childForFieldName("name");
        const name = member.type === "shorthand_property_identifier" ? member.text : key?.text;
        if (name === undefined) return [];
        if (member.type === "shorthand_property_identifier") {
          const local = locals.get(name);
          return [emit(name, local ?? { ...base("variable", member), exported: true })];
        }
        if (member.type === "method_definition")
          return [emit(name, functionDraft(member, name, true))];
        const value = member.childForFieldName("value");
        return member.type === "pair" && value !== null
          ? [emit(name, initializerDraft(name, null, value, true, member))]
          : [];
      });
    }
    const target = /^(?:module\.)?exports\.([\w$]+)$/.exec(left.text)?.[1];
    return target === undefined
      ? []
      : [emit(target, initializerDraft(target, null, right, true, statement))];
  }

  function defaultDraft(node: Node): Draft | undefined {
    if (node.type === "identifier") {
      const local = locals.get(node.text);
      return local === undefined
        ? { ...base("variable", node), exported: true }
        : { ...local, exported: true };
    }
    if (functionNodes.has(node.type)) {
      const declared = node.childForFieldName("name")?.text;
      return declared !== undefined && componentNames.has(declared)
        ? componentDraft(node, true)
        : functionDraft(node, declared ?? "default", true);
    }
    if (["class_declaration", "abstract_class_declaration", "class"].includes(node.type)) {
      return draftOf(classParts(node, normalise), node, true);
    }
    return initializerDraft("default", undefined, node, true);
  }

  function draftsOf(node: Node, exported: boolean): [string, Draft][] {
    const inner = node.type === "ambient_declaration" ? (node.namedChildren[0] ?? node) : node;
    const parts = typeDeclarationParts(inner);
    if (parts !== undefined) {
      const name = inner.childForFieldName("name")?.text;
      return name === undefined ? [] : [[name, draftOf(parts, inner, exported)]];
    }
    if (functionNodes.has(inner.type)) {
      const name = inner.childForFieldName("name")?.text;
      if (name === undefined) return [];
      if (!componentNames.has(name)) return [[name, functionDraft(inner, name, exported)]];
      return inner.type === "function_signature" ? [] : [[name, componentDraft(inner, exported)]];
    }
    if (inner.type === "internal_module" || inner.type === "module") {
      const name = normalise(inner.childForFieldName("name") ?? inner);
      const members = (inner.childForFieldName("body")?.namedChildren ?? [])
        .filter((member) => member.type === "export_statement")
        .flatMap((member) => {
          const declaration = member.childForFieldName("declaration");
          return declaration === null
            ? []
            : draftsOf(declaration, true).map(([memberName]) => memberName);
        })
        .toSorted(compareUtf8);
      return [[name, { ...base("namespace", inner), members, exported }]];
    }
    if (inner.type !== "lexical_declaration" && inner.type !== "variable_declaration") return [];
    return inner.namedChildren
      .filter((child) => child.type === "variable_declarator")
      .flatMap((declarator): [string, Draft][] => {
        const target = declarator.childForFieldName("name");
        const value = declarator.childForFieldName("value");
        const annotation = declarator.childForFieldName("type");
        if (target === null) return [];
        if (target.type !== "identifier") {
          return boundNames(target).map((name) => [
            name,
            { ...base("variable", declarator), exported },
          ]);
        }
        return [
          [
            target.text,
            initializerDraft(
              target.text,
              annotation,
              value,
              exported,
              inner.namedChildren.length === 1 ? inner : declarator,
            ),
          ],
        ];
      });
  }

  function initializerDraft(
    name: string,
    annotation: Node | null | undefined,
    value: Node | null,
    exported: boolean,
    span?: Node,
  ): Draft {
    let unwrapped = value;
    while (unwrapped !== null && wrapperNodes.has(unwrapped.type))
      unwrapped = unwrapped.namedChildren[0] ?? null;
    const at = span ?? value ?? annotation;
    const wrapped = unwrapped === null ? null : unwrap(unwrapped);
    if (wrapped !== null && componentNames.has(name) && functionNodes.has(wrapped.type)) {
      const draft = componentDraft(wrapped, exported, propsTypeArgument(unwrapped));
      return at === undefined || at === null
        ? draft
        : { ...draft, startLine: at.startPosition.row + 1, endLine: at.endPosition.row + 1 };
    }
    if (unwrapped !== null && functionNodes.has(unwrapped.type)) {
      const draft = functionDraft(unwrapped, name, exported);
      return at === undefined || at === null
        ? draft
        : { ...draft, startLine: at.startPosition.row + 1, endLine: at.endPosition.row + 1 };
    }
    const node = at ?? root;
    if (unwrapped?.type === "class") {
      return draftOf(classParts(unwrapped, normalise, name), at ?? unwrapped, exported);
    }
    if (unwrapped?.type === "object") {
      return { ...base("object", node), members: objectKeys(unwrapped), exported };
    }
    return {
      ...base("variable", node),
      type:
        annotation === null || annotation === undefined ? undefined : typeOf(annotation, normalise),
      exported,
    };
  }

  function functionDraft(node: Node, name: string, exported: boolean): Draft {
    const signature = signatureOf(node, name, normalise);
    const isOverload = node.type === "function_signature";
    return {
      ...base("function", node),
      signatures: isOverload ? [signature] : [],
      ...(!isOverload && { implementation: signature }),
      exported,
    };
  }

  function componentDraft(node: Node, exported: boolean, propsType?: Node): Draft {
    return draftOf(componentParts(node, normalise, typeDeclarations, propsType), node, exported);
  }

  function typeDeclarationParts(node: Node): TypeParts | undefined {
    switch (node.type) {
      case "class_declaration":
      case "abstract_class_declaration":
        return classParts(node, normalise);
      case "interface_declaration":
        return interfaceParts(node, normalise);
      case "type_alias_declaration":
        return typeAliasParts(node, normalise);
      case "enum_declaration":
        return enumParts(node);
      default:
        return undefined;
    }
  }
}

// `forwardRef<Ref, Props>(…)` and `memo<Props>(…)`: the props type argument.
function propsTypeArgument(node: Node | null): Node | undefined {
  if (node?.type !== "call_expression") return undefined;
  const callee = node.childForFieldName("function");
  const name =
    callee?.type === "member_expression"
      ? callee.childForFieldName("property")?.text
      : callee?.text;
  const args = node.childForFieldName("type_arguments")?.namedChildren;
  return name === "forwardRef" ? args?.[1] : name === "memo" ? args?.[0] : undefined;
}

function reExport(name: string, form: string, node: Node): ExtractedContract {
  return {
    kind: "re-export",
    name,
    form,
    signatures: [],
    overloaded: false,
    type: undefined,
    members: [],
    fields: [],
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
  };
}

function draftOf(parts: TypeParts, node: Node, exported: boolean): Draft {
  const { kind, form, fields, members, type } = parts;
  return { ...base(kind, node), form, fields, members, type, exported };
}

function base(kind: ContractKind, node: Node) {
  return {
    kind,
    signatures: [] as Signature[],
    overloaded: false,
    type: undefined as string | undefined,
    members: [] as string[],
    fields: [] as Field[],
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
  };
}

function exportClause(statement: Node): Node | undefined {
  return statement.namedChildren.find((child) => child.type === "export_clause");
}

function collectImports(statement: Node, into: Map<string, string>) {
  const specifier = statement.childForFieldName("source")?.namedChildren[0]?.text;
  if (specifier === undefined) return;
  const clause = statement.namedChildren.find((child) => child.type === "import_clause");
  for (const part of clause?.namedChildren ?? []) {
    if (part.type === "identifier") into.set(part.text, specifier);
    else if (part.type === "namespace_import")
      into.set(part.namedChildren[0]?.text ?? "", specifier);
    else {
      for (const item of part.namedChildren.filter((child) => child.type === "import_specifier")) {
        const alias = item.childForFieldName("alias") ?? item.childForFieldName("name");
        into.set(alias?.text ?? "", specifier);
      }
    }
  }
}

function objectKeys(object: Node): string[] {
  return object.namedChildren
    .flatMap((member) => {
      if (member.type === "shorthand_property_identifier") return [member.text];
      if (member.type !== "pair" && member.type !== "method_definition") return [];
      const key = member.childForFieldName("key") ?? member.childForFieldName("name");
      return key === null ? [] : [key.text];
    })
    .toSorted(compareUtf8);
}

// Source text of a node without comments and with whitespace runs collapsed to one space.
function normaliser(text: string) {
  return (node: Node): string => {
    let out = "";
    let end = -1;
    const visit = (current: Node) => {
      if (current.type === "comment") return;
      if (current.childCount === 0) {
        if (end !== -1 && current.startIndex > end) out += " ";
        out += text.slice(current.startIndex, current.endIndex);
        end = current.endIndex;
        return;
      }
      for (const child of current.children) if (child !== null) visit(child);
    };
    visit(node);
    return out;
  };
}
