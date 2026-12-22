import type { Node } from "web-tree-sitter";
import type { ContractKind } from "../model/change-model.ts";
import type { ExtractedContract } from "./extract-contracts.ts";

export type Normalise = (node: Node) => string;

export type Param = {
  name: string;
  type: string | undefined;
  optional: boolean;
  defaulted: boolean;
  rest: boolean;
};
export type Signature = { form: string; params: Param[]; returns: string | undefined };

// A member of a class, interface or object type, or a prop of a component.
export type Field = {
  name: string;
  line: string;
  type: string | undefined;
  optional: boolean;
  signature?: Signature;
  // More than one signature: the overloads of a method.
  overloads?: Signature[];
  overload?: true;
};

export const typeOf = (annotation: Node, normalise: Normalise): string =>
  normalise(annotation).replace(/^:\s*/, "");

const isThis = (param: Node) =>
  param.childForFieldName("pattern")?.type === "this" || param.text === "this";

export function boundNames(pattern: Node): string[] {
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

function paramOf(node: Node, normalise: Normalise): Param {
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
    type: annotation === null ? undefined : typeOf(annotation, normalise),
    optional,
    defaulted,
    rest,
  };
}

const paramForm = (param: Param): string => {
  const destructured = param.name.startsWith("{") || param.name.startsWith("[");
  return `${param.name}${param.optional && !destructured ? "?" : ""}: ${param.type ?? "unspecified"}${param.defaulted ? " = …" : ""}`;
};

export function parametersOf(node: Node): Node[] {
  const parameters = node.childForFieldName("parameters") ?? node.childForFieldName("parameter");
  if (parameters === null) return [];
  const list = parameters.type === "identifier" ? [parameters] : parameters.namedChildren;
  return list.filter((child) => child.type !== "comment" && !isThis(child));
}

// `name<T>(param: Type, opt?: Type = …): Return` of a function, method or signature node.
export function signatureOf(node: Node, name: string, normalise: Normalise): Signature {
  const params = parametersOf(node).map((param) => paramOf(param, normalise));
  const typeParameters = node.childForFieldName("type_parameters");
  const returnType =
    node.childForFieldName("return_type") ??
    (node.type === "construct_signature" ? node.childForFieldName("type") : null);
  const returns = returnType === null ? undefined : typeOf(returnType, normalise);
  const form = `${name}${typeParameters === null ? "" : normalise(typeParameters)}(${params.map(paramForm).join(", ")}): ${returns ?? "unspecified"}`;
  return { form, params, returns };
}

export function contractOf(
  kind: ContractKind,
  name: string,
  form: string,
  node: Node,
  extra: Partial<ExtractedContract> = {},
): ExtractedContract {
  return contractAt(kind, name, form, node.startPosition.row + 1, node.endPosition.row + 1, extra);
}

export function contractAt(
  kind: ContractKind,
  name: string,
  form: string,
  startLine: number,
  endLine: number,
  extra: Partial<ExtractedContract> = {},
): ExtractedContract {
  return {
    kind,
    name,
    form,
    signatures: [],
    overloaded: false,
    type: undefined,
    members: [],
    fields: [],
    startLine,
    endLine,
    ...extra,
  };
}

// Contracts of one kind and name merge, the range spanning first start to last end.
export function rememberContract(
  into: Map<string, ExtractedContract>,
  contract: ExtractedContract,
) {
  const key = `${contract.kind}\0${contract.name}`;
  const earlier = into.get(key);
  into.set(
    key,
    earlier === undefined
      ? contract
      : { ...earlier, endLine: Math.max(earlier.endLine, contract.endLine) },
  );
}
