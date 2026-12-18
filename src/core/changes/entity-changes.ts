import type { EntityChange } from "../model/change-model.ts";
import { compareUtf8 } from "../sorting.ts";
import type { ExtractedEntity } from "../parsing/extract-entities.ts";

const idOf = (entity: ExtractedEntity) => `${entity.kind}:${entity.name}`;

// Entities that are new, removed or whose source text differs, sorted by kind then name. A side
// that doesn't exist (a new or removed file) has no entities.
export function entityChanges(
  path: string,
  base: readonly ExtractedEntity[] = [],
  head: readonly ExtractedEntity[] = [],
): EntityChange[] {
  const baseById = new Map(base.map((entity) => [idOf(entity), entity]));
  const headById = new Map(head.map((entity) => [idOf(entity), entity]));
  const changes: EntityChange[] = [];
  for (const id of new Set([...baseById.keys(), ...headById.keys()])) {
    const before = baseById.get(id);
    const after = headById.get(id);
    const entity = after ?? before;
    if (entity === undefined || before?.text === after?.text) continue;
    changes.push({
      id: `${path}#${id}`,
      kind: entity.kind,
      name: entity.name,
      status: before === undefined ? "new" : after === undefined ? "removed" : "changed",
      ...(before && { base: { startLine: before.startLine, endLine: before.endLine } }),
      ...(after && { head: { startLine: after.startLine, endLine: after.endLine } }),
    });
  }
  return changes.toSorted(
    (first, second) => compareUtf8(first.kind, second.kind) || compareUtf8(first.name, second.name),
  );
}
