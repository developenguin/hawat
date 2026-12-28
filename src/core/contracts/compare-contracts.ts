import type { ContractChange, EntityKind, UnlinkedFile } from "../model/change-model.ts";
import type { ExtractedContract, Field, Param, Signature } from "../parsing/extract-contracts.ts";
import type { ExtractedEntity } from "../parsing/extract-entities.ts";
import type { Analysis, Parsers } from "../parsing/parsers.ts";
import { compareUtf8 } from "../sorting.ts";

type Side = { path: string; analysis: Analysis | undefined };

// Contract changes of all changed files (R18, R19), sorted breaking first, then by path, kind and name. A renamed file's
// contracts are removed under the old path and added under the new one.
export function contractChanges(
  files: readonly UnlinkedFile[],
  parsers: Parsers,
): ContractChange[] {
  const analyse = (file: UnlinkedFile, side: "base" | "head"): Analysis | undefined => {
    const text = file[side]?.text;
    return file.kind !== "supported" || file.language === undefined || text === undefined
      ? undefined
      : parsers.analyse(file.language, text);
  };
  return files
    .flatMap((file): ContractChange[] => {
      const base: Side = { path: file.previousPath ?? file.path, analysis: analyse(file, "base") };
      const head: Side = { path: file.path, analysis: analyse(file, "head") };
      return compareSides(base, head);
    })
    .toSorted(
      (a, b) =>
        Number(b.breaking) - Number(a.breaking) ||
        compareUtf8(a.path, b.path) ||
        compareUtf8(a.kind, b.kind) ||
        compareUtf8(a.name, b.name),
    );
}

const key = (contract: ExtractedContract) => `${contract.kind}\0${contract.name}`;

function compareSides(base: Side, head: Side): ContractChange[] {
  const moved = base.path !== head.path;
  const before = new Map((base.analysis?.contracts ?? []).map((c) => [key(c), c]));
  const after = new Map((head.analysis?.contracts ?? []).map((c) => [key(c), c]));
  const changes: ContractChange[] = [];
  for (const [id, was] of before) {
    const now = moved ? undefined : after.get(id);
    if (now === undefined) changes.push(change(base, was, undefined));
    else if (was.form !== now.form) changes.push(change(head, was, now));
  }
  for (const [id, now] of after) {
    if (moved || !before.has(id)) changes.push(change(head, undefined, now));
  }
  return changes;
}

function change(
  side: Side,
  was: ExtractedContract | undefined,
  now: ExtractedContract | undefined,
): ContractChange {
  const contract = now ?? was;
  if (contract === undefined) throw new Error("A contract change needs a contract");
  const reasons =
    was !== undefined && now === undefined
      ? ["removed"]
      : was && now
        ? breakingReasons(was, now)
        : [];
  const entityId = entityOf(side.analysis?.entities ?? [], contract);
  return {
    id: `${side.path}#contract:${contract.kind}:${contract.name}`,
    path: side.path,
    kind: contract.kind,
    name: contract.name,
    status: was === undefined ? "added" : now === undefined ? "removed" : "changed",
    breaking: reasons.length > 0,
    breakingReasons: reasons.toSorted(compareUtf8),
    ...(was && { before: was.form }),
    ...(now && { after: now.form }),
    ...(entityId && { entityId: `${side.path}#${entityId}` }),
    ...(was && { base: { startLine: was.startLine, endLine: was.endLine } }),
    ...(now && { head: { startLine: now.startLine, endLine: now.endLine } }),
  };
}

const entityKinds: Partial<Record<string, EntityKind[]>> = {
  function: ["function"],
  variable: ["variable"],
  object: ["variable"],
  class: ["class"],
  component: ["component"],
  type: ["type"],
  interface: ["interface"],
  enum: ["enum"],
  "html-id": ["element"],
  "css-keyframes": ["keyframes"],
};

function entityOf(
  entities: readonly ExtractedEntity[],
  contract: ExtractedContract,
): string | undefined {
  const kinds = entityKinds[contract.kind] ?? [];
  const found = entities.find(
    (entity) => entity.name === contract.name && kinds.includes(entity.kind),
  );
  return found === undefined ? undefined : `${found.kind}:${found.name}`;
}

function breakingReasons(was: ExtractedContract, now: ExtractedContract): string[] {
  switch (was.kind) {
    case "function":
      return functionReasons(was, now);
    case "variable":
      return typeChanged(was.type, now.type) ? ["type changed"] : [];
    case "object":
      return removed(was.members, now.members, "key");
    case "namespace":
    case "enum":
      return removed(was.members, now.members, "member");
    case "class":
      return fieldReasons(was, now, { noun: "member", methods: true });
    case "type":
    case "interface":
      return was.type !== undefined || now.type !== undefined
        ? was.type === now.type
          ? []
          : ["type changed"]
        : fieldReasons(was, now, { noun: "member", required: "now required" });
    case "client-endpoint":
      return [
        ...(was.type === now.type ? [] : ["kind changed"]),
        ...(was.members[0] === now.members[0] ? [] : ["path changed"]),
      ];
    case "component":
      return fieldReasons(was, now, { noun: "prop", added: true, required: "now required" });
    default:
      return [];
  }
}

const removed = (before: readonly string[], after: readonly string[], noun: string) =>
  before.filter((name) => !after.includes(name)).map((name) => `${noun} ${name} removed`);

// Unannotated types never count as a change.
const typeChanged = (before: string | undefined, after: string | undefined) =>
  before !== undefined && after !== undefined && before !== after;

function functionReasons(was: ExtractedContract, now: ExtractedContract): string[] {
  if (was.overloaded || now.overloaded) {
    const heads = new Set(now.signatures.map((signature) => signature.form));
    return was.signatures.some((signature) => !heads.has(signature.form))
      ? ["overload removed"]
      : [];
  }
  const [from, to] = [was.signatures[0], now.signatures[0]];
  return from === undefined || to === undefined ? [] : signatureReasons(from, to, widened);
}

type Accepts = (before: string, after: string) => boolean;

// `accepts` says when a parameter's new type still takes everything the old one did.
function signatureReasons(was: Signature, now: Signature, accepts?: Accepts): string[] {
  const reasons: string[] = [];
  for (const [position, before] of was.params.entries()) {
    const after = now.params[position];
    if (after === undefined) reasons.push(`parameter ${label(before)} removed`);
    else {
      if (before.optional && !after.optional)
        reasons.push(`parameter ${label(after)} now required`);
      if (typeChanged(before.type, after.type) && !accepts?.(before.type ?? "", after.type ?? ""))
        reasons.push(`parameter ${label(after)} type changed`);
    }
  }
  for (const added of now.params.slice(was.params.length)) {
    if (isRequired(added)) reasons.push(`required parameter ${label(added)} added`);
  }
  if (typeChanged(was.returns, now.returns)) reasons.push("return type changed");
  return reasons;
}

// Every alternative of the old type is still one of the new type's, compared as text.
const widened: Accepts = (before, after) => {
  const kept = new Set(alternatives(after));
  return alternatives(before).every((alternative) => kept.has(alternative));
};

// The top-level members of a union type. A function type runs to the end of the text, and a
// conditional type isn't a union.
function alternatives(type: string): string[] {
  const members: string[] = [];
  let depth = 0;
  let start = 0;
  let isFunction = false;
  for (const match of type.matchAll(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|=>|[<([{>)\]}|?]/g,
  )) {
    const [token] = match;
    if (/^[<([{]$/.test(token)) depth += 1;
    else if (/^[>)\]}]$/.test(token)) depth -= 1;
    else if (depth > 0) continue;
    else if (token === "=>") isFunction = true;
    else if (token === "?") return [type];
    else if (token === "|" && !isFunction) {
      members.push(type.slice(start, match.index));
      start = match.index + 1;
    }
  }
  members.push(type.slice(start));
  return (
    members
      // Only a function type wrapped whole: it then opens with a second bracket.
      .map((member) => member.trim().replace(/^\(([(<].*=>.*)\)$/, "$1"))
      .filter((member) => member !== "")
  );
}

const isRequired = (param: Param) => !param.optional && !param.rest;

// Destructured parameters have no name of their own.
const label = (param: Param) => (/^\.{0,3}[{[]/.test(param.name) ? "{…}" : param.name);

type FieldRules = { noun: string; methods?: boolean; added?: boolean; required?: string };

// Members and props compare by name; a class method breaks by the function rules, prefixed with
// the member.
function fieldReasons(was: ExtractedContract, now: ExtractedContract, rules: FieldRules): string[] {
  const after = new Map(now.fields.map((field) => [field.name, field]));
  const before = new Set(was.fields.map((field) => field.name));
  const reasons: string[] = [];
  for (const field of was.fields) {
    const next = after.get(field.name);
    if (next === undefined) reasons.push(`${rules.noun} ${field.name} removed`);
    else if (rules.methods && field.signature && next.signature)
      reasons.push(
        ...methodReasons(field, next).map((reason) => `${rules.noun} ${field.name}: ${reason}`),
      );
    else if (field.signature && next.signature) {
      if (signatureReasons(field.signature, next.signature).length > 0)
        reasons.push(`${rules.noun} ${field.name} type changed`);
    } else {
      if (rules.required !== undefined && field.optional && !next.optional)
        reasons.push(`${rules.noun} ${field.name} ${rules.required}`);
      if (typeChanged(field.type, next.type))
        reasons.push(`${rules.noun} ${field.name} type changed`);
    }
  }
  if (rules.added) {
    for (const field of now.fields) {
      if (!before.has(field.name) && !field.optional)
        reasons.push(`required ${rules.noun} ${field.name} added`);
    }
  }
  return reasons;
}

function methodReasons(was: Field, now: Field): string[] {
  if (was.overloads === undefined && now.overloads === undefined) {
    return was.signature && now.signature
      ? signatureReasons(was.signature, now.signature, widened)
      : [];
  }
  const kept = new Set((now.overloads ?? [now.signature]).map((signature) => signature?.form));
  return (was.overloads ?? [was.signature]).some((signature) => !kept.has(signature?.form))
    ? ["overload removed"]
    : [];
}
