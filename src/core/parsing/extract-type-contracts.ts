import type { Node } from "web-tree-sitter";
import { compareUtf8 } from "../sorting.ts";
import {
  boundNames,
  type Field,
  type Normalise,
  parametersOf,
  signatureOf,
  typeOf,
} from "./contract-parts.ts";

export type TypeParts = {
  kind: "class" | "interface" | "type" | "enum" | "component";
  form: string;
  fields: Field[];
  members: string[];
  type: string | undefined;
};

const byName = (a: Field, b: Field) => compareUtf8(a.name, b.name);
// Accessors sort by the property they belong to.
const byMemberName = (a: Field, b: Field) =>
  compareUtf8(a.name.replace(/^[gs]et /, ""), b.name.replace(/^[gs]et /, "")) || byName(a, b);
const hasToken = (node: Node, token: string) =>
  node.children.some((child) => child?.type === token);
const withoutReturn = (form: string) => form.replace(/: unspecified$/, "");

function keyOf(member: Node): string | undefined {
  return (member.childForFieldName("name") ?? member.childForFieldName("key"))?.text;
}

// Members of an object type or interface body.
export function typeMembers(body: Node, normalise: Normalise): Field[] {
  return body.namedChildren
    .flatMap((member): Field[] => {
      const annotation = member.childForFieldName("type");
      const type = annotation === null ? undefined : typeOf(annotation, normalise);
      const optional = hasToken(member, "?");
      const readonly = hasToken(member, "readonly") ? "readonly " : "";
      switch (member.type) {
        case "property_signature": {
          const name = keyOf(member) ?? "";
          return [
            {
              name,
              line: `${readonly}${name}${optional ? "?" : ""}: ${type ?? "unspecified"}`,
              type,
              optional,
            },
          ];
        }
        case "method_signature": {
          const name = keyOf(member) ?? "";
          const signature = signatureOf(member, name, normalise);
          return [
            {
              name,
              line: optional ? signature.form.replace(name, `${name}?`) : signature.form,
              type: signature.form,
              optional,
              signature,
            },
          ];
        }
        case "call_signature":
        case "construct_signature": {
          const name = member.type === "call_signature" ? "()" : "new()";
          const signature = signatureOf(member, name, normalise);
          return [{ name, line: signature.form, type: signature.form, optional: false, signature }];
        }
        case "index_signature": {
          const name = normalise(member)
            .replace(/:[^:\]]*$/, "")
            .replace(/^readonly /, "");
          return [{ name, line: normalise(member), type: normalise(member), optional: false }];
        }
        default:
          return [];
      }
    })
    .toSorted(byName);
}

function head(keyword: string, node: Node, normalise: Normalise, heritage: (Node | null)[]) {
  const typeParameters = node.childForFieldName("type_parameters");
  const name = `${keyword} ${node.childForFieldName("name")?.text ?? ""}`;
  return [
    `${name}${typeParameters === null ? "" : normalise(typeParameters)}`,
    ...heritage.filter((clause) => clause !== null).map((clause) => normalise(clause)),
  ].join(" ");
}

export function interfaceParts(node: Node, normalise: Normalise): TypeParts {
  const fields = typeMembers(node.childForFieldName("body") ?? node, normalise);
  const extending =
    node.namedChildren.find((child) => child.type === "extends_type_clause") ?? null;
  return {
    kind: "interface",
    form: [
      head("interface", node, normalise, [extending]),
      ...fields.map((field) => field.line),
    ].join("\n"),
    fields,
    members: [],
    type: undefined,
  };
}

export function typeAliasParts(node: Node, normalise: Normalise): TypeParts {
  const value = node.childForFieldName("value");
  const text = value === null ? "unspecified" : normalise(value);
  if (value?.type !== "object_type") {
    return { kind: "type", form: text, fields: [], members: [], type: text };
  }
  const fields = typeMembers(value, normalise);
  return {
    kind: "type",
    form: [head("type", node, normalise, []), ...fields.map((field) => field.line)].join("\n"),
    fields,
    members: [],
    type: undefined,
  };
}

export function enumParts(node: Node): TypeParts {
  const members = (node.childForFieldName("body")?.namedChildren ?? [])
    .map((member) => (member.type === "enum_assignment" ? keyOf(member) : member.text) ?? "")
    .toSorted(compareUtf8);
  return { kind: "enum", form: members.join("\n"), fields: [], members, type: undefined };
}

export function classParts(node: Node, normalise: Normalise): TypeParts {
  const fields = (node.childForFieldName("body")?.namedChildren ?? [])
    .flatMap((member): Field[] => {
      const modifier = member.namedChildren.find(
        (child) => child.type === "accessibility_modifier",
      )?.text;
      const name = keyOf(member) ?? "";
      if (modifier === "private" || name.startsWith("#")) return [];
      const prefix = [
        modifier === "protected" ? "protected" : "",
        hasToken(member, "static") ? "static" : "",
        hasToken(member, "abstract") ? "abstract" : "",
        hasToken(member, "readonly") ? "readonly" : "",
      ]
        .filter(Boolean)
        .map((word) => `${word} `)
        .join("");
      if (member.type === "index_signature") {
        return [
          { name: normalise(member), line: normalise(member), type: undefined, optional: false },
        ];
      }
      if (member.type === "public_field_definition") {
        const annotation = member.childForFieldName("type");
        const type = annotation === null ? undefined : typeOf(annotation, normalise);
        const optional = hasToken(member, "?");
        return [
          {
            name,
            line: `${prefix}${name}${optional ? "?" : ""}: ${type ?? "unspecified"}`,
            type,
            optional,
          },
        ];
      }
      if (
        member.type !== "method_definition" &&
        member.type !== "abstract_method_signature" &&
        member.type !== "method_signature"
      )
        return [];
      const accessor = hasToken(member, "get") ? "get" : hasToken(member, "set") ? "set" : "";
      const signature = signatureOf(member, name, normalise);
      const form =
        accessor === "" && name !== "constructor" ? signature.form : withoutReturn(signature.form);
      const written = accessor === "get" ? signature.form : form;
      return [
        {
          name: accessor === "" ? name : `${accessor} ${name}`,
          line: `${prefix}${accessor ? `${accessor} ` : ""}${written}`,
          type: undefined,
          optional: false,
          signature,
        },
      ];
    })
    .toSorted(byMemberName);
  const heritage = node.namedChildren.find((child) => child.type === "class_heritage") ?? null;
  const keyword = node.type === "abstract_class_declaration" ? "abstract class" : "class";
  return {
    kind: "class",
    form: [head(keyword, node, normalise, [heritage]), ...fields.map((field) => field.line)].join(
      "\n",
    ),
    fields,
    members: [],
    type: undefined,
  };
}

const pseudoProp = (type: string | undefined): Field[] => [
  { name: "(props)", line: `(props): ${type ?? "unspecified"}`, type, optional: false },
];

// Props from the first parameter: an inline object type, a type declared in the same file, the
// destructured names, or one pseudo-prop `(props)`.
export function componentParts(
  node: Node,
  normalise: Normalise,
  declared: ReadonlyMap<string, Node>,
): TypeParts {
  const first = parametersOf(node)[0];
  const annotation = first?.childForFieldName("type") ?? null;
  let fields: Field[] = [];
  if (first !== undefined) {
    const type = annotation?.namedChildren[0];
    const target = type?.type === "type_identifier" ? declared.get(type.text) : type;
    const body =
      target?.type === "object_type"
        ? target
        : target?.type === "interface_declaration"
          ? target.childForFieldName("body")
          : target?.type === "type_alias_declaration" &&
              target.childForFieldName("value")?.type === "object_type"
            ? target.childForFieldName("value")
            : null;
    const pattern = first.childForFieldName("pattern") ?? first;
    if (annotation !== null) {
      fields =
        body === null || body === undefined
          ? pseudoProp(typeOf(annotation, normalise))
          : typeMembers(body, normalise);
    } else if (pattern.type === "object_pattern") {
      fields = pattern.namedChildren.flatMap((entry) =>
        boundNames(entry).map((name) => {
          const optional =
            entry.type === "object_assignment_pattern" ||
            entry.childForFieldName("value")?.type === "assignment_pattern";
          return {
            name,
            line: `${name}${optional ? "?" : ""}: unspecified`,
            type: undefined,
            optional,
          };
        }),
      );
    } else {
      fields = pseudoProp(undefined);
    }
  }
  fields = fields.toSorted(byName);
  return {
    kind: "component",
    form: fields.map((field) => field.line).join("\n"),
    fields,
    members: [],
    type: undefined,
  };
}
