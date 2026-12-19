import type { Node } from "web-tree-sitter";
import type { ContractKind } from "../model/change-model.ts";
import type { ExtractedContract } from "./extract-contracts.ts";

const serverMethods = new Set(["get", "post", "put", "patch", "delete", "options", "head", "all"]);
const httpClients = new Set([
  "axios",
  "http",
  "https",
  "fetch",
  "ky",
  "got",
  "request",
  "superagent",
  "api",
  "client",
]);
const routerFactories = new Set([
  "createBrowserRouter",
  "createHashRouter",
  "createMemoryRouter",
  "createStaticRouter",
  "useRoutes",
]);
const apiFactories = new Set(["createApi", "injectEndpoints"]);

// Server endpoints, RTK Query endpoints and React Router routes anywhere in the file, an endpoint or
// route registered more than once merged into one contract. A client endpoint keeps its kind
// (`query` or `mutation`) in `type` and its path in `members[0]`.
export function extractEndpointContracts(root: Node): ExtractedContract[] {
  const found = [
    ...root.descendantsOfType("call_expression").flatMap(serverEndpoint),
    ...root.descendantsOfType("call_expression").flatMap(clientEndpoints),
    ...routes(root),
  ];
  const merged = new Map<string, ExtractedContract>();
  for (const contract of found) {
    const key = `${contract.kind}\0${contract.name}`;
    const earlier = merged.get(key);
    merged.set(
      key,
      earlier === undefined
        ? contract
        : {
            ...earlier,
            startLine: Math.min(earlier.startLine, contract.startLine),
            endLine: Math.max(earlier.endLine, contract.endLine),
          },
    );
  }
  return [...merged.values()];
}

function contractOf(
  kind: ContractKind,
  name: string,
  form: string,
  node: Node,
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
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
    ...extra,
  };
}

// The value of a string literal or a template literal without substitutions.
function literal(node: Node | null | undefined): string | undefined {
  if (node === null || node === undefined) return undefined;
  if (node.type === "string") return node.text.slice(1, -1);
  if (
    node.type === "template_string" &&
    node.namedChildren.every((c) => c.type !== "template_substitution")
  )
    return node.text.slice(1, -1);
  return undefined;
}

const nameOf = (node: Node | null): string | undefined =>
  node?.type === "member_expression" ? node.childForFieldName("property")?.text : node?.text;

function serverEndpoint(call: Node): ExtractedContract[] {
  const callee = call.childForFieldName("function");
  if (callee?.type !== "member_expression") return [];
  const method = callee.childForFieldName("property")?.text ?? "";
  const receiver = nameOf(callee.childForFieldName("object"));
  const args = call.childForFieldName("arguments")?.namedChildren ?? [];
  if (receiver !== undefined && httpClients.has(receiver)) return [];
  const handler = args.at(-1);
  if (
    handler === undefined ||
    !["arrow_function", "function_expression", "function", "identifier"].includes(handler.type)
  )
    return [];
  let verb: string | undefined;
  let path: string | undefined;
  if (serverMethods.has(method) && args.length >= 2) {
    verb = method.toUpperCase();
    path = literal(args[0]);
  } else if (method === "on" && args.length >= 3) {
    verb = literal(args[0])?.toUpperCase();
    path = literal(args[1]);
  }
  if (verb === undefined || path === undefined || !path.startsWith("/")) return [];
  const name = `${verb} ${path}`;
  return [contractOf("server-endpoint", name, name, call)];
}

function clientEndpoints(call: Node): ExtractedContract[] {
  const factory = nameOf(call.childForFieldName("function"));
  const options = call.childForFieldName("arguments")?.namedChildren[0];
  if (factory === undefined || !apiFactories.has(factory) || options?.type !== "object") return [];
  const endpoints = options.namedChildren.find(
    (member) =>
      (member.childForFieldName("key") ?? member.childForFieldName("name"))?.text === "endpoints",
  );
  const definition = endpoints?.childForFieldName("value") ?? endpoints;
  if (definition === undefined) return [];
  const builder =
    definition.childForFieldName("parameters")?.namedChildren[0] ??
    definition.childForFieldName("parameter");
  const builderName =
    builder?.type === "identifier" ? builder.text : builder?.childForFieldName("pattern")?.text;
  return (returnedObject(definition)?.namedChildren ?? [])
    .filter((pair) => pair.type === "pair")
    .flatMap((pair): ExtractedContract[] => {
      const value = pair.childForFieldName("value");
      const callee = value?.type === "call_expression" ? value.childForFieldName("function") : null;
      const kind =
        callee?.type === "member_expression"
          ? callee.childForFieldName("property")?.text
          : undefined;
      const receiver = callee?.childForFieldName("object")?.text;
      const key = pair.childForFieldName("key");
      if ((kind !== "query" && kind !== "mutation") || receiver !== builderName || key === null)
        return [];
      const path =
        endpointPath(value?.childForFieldName("arguments")?.namedChildren[0]) ?? "dynamic";
      const name = literal(key) ?? key.text;
      return [
        contractOf("client-endpoint", name, `${kind} ${path}`, pair, {
          type: kind,
          members: [path],
        }),
      ];
    });
}

// `query: () => "/x"` and `query: () => ({ url: "/x" })`.
// The object an `endpoints` callback returns.
function returnedObject(definition: Node): Node | undefined {
  const body = unwrapped(definition.childForFieldName("body"));
  if (body?.type === "object") return body;
  const returned = body?.descendantsOfType("return_statement")[0]?.namedChildren[0];
  const object = unwrapped(returned);
  return object?.type === "object" ? object : undefined;
}

// `query: () => "/x"` and `query: () => ({ url: "/x" })`.
function endpointPath(options: Node | undefined): string | undefined {
  if (options?.type !== "object") return undefined;
  const query = options.namedChildren.find(
    (member) =>
      (member.childForFieldName("key") ?? member.childForFieldName("name"))?.text === "query",
  );
  let body =
    query?.childForFieldName("value")?.childForFieldName("body") ??
    query?.childForFieldName("body");
  while (body?.type === "parenthesized_expression") body = body.namedChildren[0] ?? null;
  if (body?.type === "object") {
    const url = body.namedChildren.find(
      (member) => member.childForFieldName("key")?.text === "url",
    );
    return literal(url?.childForFieldName("value"));
  }
  return literal(body);
}

// React Router paths: parent + "/" + child, a child starting with "/" stands alone.
function joinPaths(parent: string, child: string): string {
  const joined = (child.startsWith("/") ? child : `${parent}/${child}`).replaceAll(/\/{2,}/g, "/");
  return joined.length > 1 && joined.endsWith("/") ? joined.slice(0, -1) : joined;
}

function routes(root: Node): ExtractedContract[] {
  const found: ExtractedContract[] = [];
  const add = (path: string, node: Node) => found.push(contractOf("ui-route", path, path, node));
  const jsxRoutes = (nodes: readonly Node[], parent: string) => {
    for (const child of nodes) {
      const tag =
        child.type === "jsx_element"
          ? child.childForFieldName("open_tag")
          : child.type === "jsx_self_closing_element"
            ? child
            : null;
      if (tag?.childForFieldName("name")?.text === "Route") {
        const attributes = tag.namedChildren.filter((a) => a.type === "jsx_attribute");
        const attribute = attributes.find((a) => a.namedChildren[0]?.text === "path");
        const value = attribute?.namedChildren[1];
        const text = resolved(
          value?.type === "jsx_expression" ? value.namedChildren[0] : value,
          child,
        );
        const spread = tag.namedChildren.some((a) => a.type === "jsx_expression");
        if ((attribute !== undefined && text === undefined) || spread) continue;
        const isIndex = attributes.some((a) => a.namedChildren[0]?.text === "index");
        const path = text === undefined ? parent : joinPaths(parent, text);
        if (text !== undefined && !isIndex) add(path, child);
        jsxRoutes(child.namedChildren, path);
      } else {
        jsxRoutes(child.namedChildren, parent);
      }
    }
  };
  const objectRoutes = (list: Node, parent: string) => {
    for (const route of list.namedChildren.filter((entry) => entry.type === "object")) {
      const pairs = route.namedChildren.filter((member) => member.type === "pair");
      const get = (key: string) =>
        pairs
          .find((pair) => pair.childForFieldName("key")?.text === key)
          ?.childForFieldName("value");
      const pathNode = get("path");
      const shorthand = route.namedChildren.some(
        (member) => member.type === "shorthand_property_identifier" && member.text === "path",
      );
      const text = shorthand ? literal(lookup(route, "path")) : resolved(pathNode, route);
      const spread = route.namedChildren.some((member) => member.type === "spread_element");
      if (((pathNode !== undefined || shorthand) && text === undefined) || spread) continue;
      const path = text === undefined ? parent : joinPaths(parent, text);
      if (text !== undefined && get("index")?.text !== "true") add(path, route);
      const childNode = get("children");
      const children =
        childNode?.type === "identifier" ? lookup(route, childNode.text) : unwrapped(childNode);
      if (children?.type === "array") objectRoutes(children, path);
    }
  };
  const topLevel = root.descendantsOfType(["jsx_element", "jsx_self_closing_element"]);
  const routeElements = topLevel.filter(
    (node) =>
      (node.type === "jsx_element" ? node.childForFieldName("open_tag") : node)?.childForFieldName(
        "name",
      )?.text === "Route",
  );
  const outermost = routeElements.filter(
    (node) =>
      !routeElements.some(
        (other) =>
          other !== node && other.startIndex <= node.startIndex && other.endIndex >= node.endIndex,
      ),
  );
  jsxRoutes(outermost, "");
  for (const call of root.descendantsOfType("call_expression")) {
    if (!routerFactories.has(nameOf(call.childForFieldName("function")) ?? "")) continue;
    let list = unwrapped(call.childForFieldName("arguments")?.namedChildren[0]);
    if (list?.type === "identifier") list = lookup(call, list.text);
    if (list?.type === "array") objectRoutes(list, "");
  }
  return found;
}

const wrappers = new Set(["as_expression", "satisfies_expression", "parenthesized_expression"]);

function unwrapped(node: Node | null | undefined): Node | undefined {
  let value = node;
  while (value && wrappers.has(value.type)) value = value.namedChildren[0];
  return value ?? undefined;
}

// The value of the nearest `const`, `let` or `var` named `name`, looking outwards from `from`.
function lookup(from: Node, name: string): Node | undefined {
  for (let scope = from.parent; scope !== null; scope = scope.parent) {
    if (scope.type !== "program" && scope.type !== "statement_block") continue;
    const declarator = scope.namedChildren
      .map((statement) =>
        statement.type === "export_statement"
          ? statement.childForFieldName("declaration")
          : statement,
      )
      .filter(
        (statement) =>
          statement?.type === "lexical_declaration" || statement?.type === "variable_declaration",
      )
      .flatMap((statement) => statement?.namedChildren ?? [])
      .find((candidate) => candidate.childForFieldName("name")?.text === name);
    if (declarator !== undefined) return unwrapped(declarator.childForFieldName("value"));
  }
  return undefined;
}

// A string literal, or an identifier naming a `const` string literal in an enclosing scope.
function resolved(node: Node | null | undefined, from: Node): string | undefined {
  const direct = literal(node);
  if (direct !== undefined || node?.type !== "identifier") return direct;
  return literal(lookup(from, node.text));
}
