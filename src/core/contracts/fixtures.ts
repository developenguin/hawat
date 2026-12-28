import type { UnlinkedFile } from "../model/change-model.ts";
import { loadParsers } from "../parsing/parsers.ts";
import { contractChanges } from "./compare-contracts.ts";

export const parsers = await loadParsers();

export function fileOf(
  base: string | undefined,
  head: string | undefined,
  extra: Partial<UnlinkedFile> = {},
): UnlinkedFile {
  return {
    path: "src/a.tsx",
    status: "changed",
    kind: "supported",
    language: "tsx",
    notes: [],
    lines: { added: 0, removed: 0 },
    hunks: [],
    entities: [],
    ...(base !== undefined && { base: { text: base, highlights: [] } }),
    ...(head !== undefined && { head: { text: head, highlights: [] } }),
    ...extra,
  };
}

export const compare = (base: string, head: string) =>
  contractChanges([fileOf(base, head)], parsers);
