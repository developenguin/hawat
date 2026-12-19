import type { Node } from "web-tree-sitter";
import type { ContractKind } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";

export type Param = {
  name: string;
  type: string | undefined;
  optional: boolean;
  defaulted: boolean;
  rest: boolean;
};
export type Signature = { form: string; params: Param[]; returns: string | undefined };

export type ExtractedContract = {
  kind: ContractKind;
  name: string;
  // Normalised form (interface-change-model, "Normalised form").
  form: string;
  signatures: Signature[];
  overloaded: boolean;
  type: string | undefined;
  members: string[];
  startLine: number;
  endLine: number;
};

type Draft = Omit<ExtractedContract, "name" | "form"> & {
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

// Contracts of a TS/JS file for the kinds function, variable, object, namespace and re-export.
// Components belong to their own rules and are skipped.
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
    if (draft.exported && !componentNames.has(name)) results.push(emit(name, draft));
  }
  for (const statement of root.namedChildren) {
    const clause = statement.type === "export_statement" ? exportClause(statement) : undefined;
    if (clause === undefined || statement.childForFieldName("source") !== null) continue;
    for (const specifier of clause.namedChildren.filter((c) => c.type === "export_specifier")) {
      const local = specifier.childForFieldName("name")?.text ?? "";
      const exportedName = specifier.childForFieldName("alias")?.text ?? local;
      const draft = locals.get(local);
      const from = imports.get(local);
      if (draft !== undefined && componentNames.has(local)) continue;
      if (draft !== undefined) results.push(emit(exportedName, draft));
      else if (from !== undefined)
        results.push(reExport(exportedName, `from "${from}"`, specifier));
    }
  }
  return [...results, ...reExports.values()];

  function emit(name: string, draft: Draft): ExtractedContract {
    const signatures =
      draft.signatures.length > 0
        ? draft.signatures
        : draft.implementation
          ? [draft.implementation]
          : [];
    const form =
      draft.kind === "function"
        ? signatures.map((signature) => signature.form).join("\n")
        : draft.kind === "variable"
          ? (draft.type ?? "unspecified")
          : draft.members.join("\n");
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
    return target === undefined || componentNames.has(target)
      ? []
      : [emit(target, initializerDraft(target, null, right, true, statement))];
  }

  function defaultDraft(node: Node): Draft | undefined {
    if (node.type === "identifier") {
      const local = locals.get(node.text);
      if (componentNames.has(node.text)) return undefined;
      return local === undefined
        ? { ...base("variable", node), exported: true }
        : { ...local, exported: true };
    }
    if (functionNodes.has(node.type)) {
      const declared = node.childForFieldName("name")?.text;
      if (declared !== undefined && componentNames.has(declared)) return undefined;
      return functionDraft(node, declared ?? "default", true);
    }
    if (node.type === "class_declaration" || node.type === "class") return undefined;
    return initializerDraft("default", undefined, node, true);
  }

  function draftsOf(node: Node, exported: boolean): [string, Draft][] {
    const inner = node.type === "ambient_declaration" ? (node.namedChildren[0] ?? node) : node;
    if (functionNodes.has(inner.type)) {
      const name = inner.childForFieldName("name")?.text;
      return name === undefined ? [] : [[name, functionDraft(inner, name, exported)]];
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
    if (unwrapped !== null && functionNodes.has(unwrapped.type)) {
      const draft = functionDraft(unwrapped, name, exported);
      return at === undefined || at === null
        ? draft
        : { ...draft, startLine: at.startPosition.row + 1, endLine: at.endPosition.row + 1 };
    }
    const node = at ?? root;
    if (unwrapped?.type === "object") {
      return { ...base("object", node), members: objectKeys(unwrapped), exported };
    }
    return {
      ...base("variable", node),
      type: annotation === null || annotation === undefined ? undefined : typeOf(annotation),
      exported,
    };
  }

  function functionDraft(node: Node, name: string, exported: boolean): Draft {
    const parameters = node.childForFieldName("parameters") ?? node.childForFieldName("parameter");
    const params = (
      parameters === null
        ? []
        : parameters.type === "identifier"
          ? [parameters]
          : parameters.namedChildren
    )
      .filter((child) => child.type !== "comment" && !isThis(child))
      .map(paramOf);
    const typeParameters = node.childForFieldName("type_parameters");
    const returnType = node.childForFieldName("return_type");
    const returns = returnType === null ? undefined : typeOf(returnType);
    const form = `${name}${typeParameters === null ? "" : normalise(typeParameters)}(${params.map(paramForm).join(", ")}): ${returns ?? "unspecified"}`;
    const signature: Signature = { form, params, returns };
    const isOverload = node.type === "function_signature";
    return {
      ...base("function", node),
      signatures: isOverload ? [signature] : [],
      ...(!isOverload && { implementation: signature }),
      exported,
    };
  }

  function paramOf(node: Node): Param {
    let pattern: Node | null = node;
    let annotation: Node | null = null;
    let optional = false;
    let defaulted = false;
    if (node.type === "required_parameter" || node.type === "optional_parameter") {
      pattern = node.childForFieldName("pattern");
      annotation = node.childForFieldName("type");
      defaulted = node.childForFieldName("value") !== null;
      optional = node.type === "optional_parameter" || defaulted;
    } else if (node.type === "assignment_pattern") {
      pattern = node.childForFieldName("left");
      defaulted = true;
      optional = true;
    }
    const rest = pattern?.type === "rest_pattern";
    const target = rest ? (pattern?.namedChildren[0] ?? null) : pattern;
    const bound =
      target === null
        ? ""
        : target.type === "object_pattern"
          ? `{${boundNames(target).join(", ")}}`
          : target.type === "array_pattern"
            ? `[${boundNames(target).join(", ")}]`
            : target.text;
    return {
      name: `${rest ? "..." : ""}${bound}`,
      type: annotation === null ? undefined : typeOf(annotation),
      optional,
      defaulted,
      rest,
    };
  }

  function typeOf(annotation: Node): string {
    return normalise(annotation).replace(/^:\s*/, "");
  }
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
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
  };
}

function base(kind: ContractKind, node: Node) {
  return {
    kind,
    signatures: [] as Signature[],
    overloaded: false,
    type: undefined as string | undefined,
    members: [] as string[],
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
  };
}

const isThis = (param: Node) =>
  param.childForFieldName("pattern")?.type === "this" || param.text === "this";

function paramForm(param: Param): string {
  const destructured = param.name.startsWith("{") || param.name.startsWith("[");
  return `${param.name}${param.optional && !destructured ? "?" : ""}: ${param.type ?? "unspecified"}${param.defaulted ? " = …" : ""}`;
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

function boundNames(pattern: Node): string[] {
  if (pattern.type === "identifier" || pattern.type === "shorthand_property_identifier_pattern")
    return [pattern.text];
  if (pattern.type === "pair_pattern") {
    const value = pattern.childForFieldName("value");
    return value === null ? [] : boundNames(value);
  }
  if (pattern.type === "assignment_pattern" || pattern.type === "object_assignment_pattern") {
    const left = pattern.childForFieldName("left");
    return left === null ? [] : boundNames(left);
  }
  return pattern.namedChildren.flatMap(boundNames);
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
