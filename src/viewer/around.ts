import type { ChangeModel } from "../core/model/change-model.ts";
import { compareUtf8 } from "./compare.ts";
import type { Selected } from "./selection.ts";

type Model = Pick<ChangeModel, "files" | "graph">;

// What a file imports: at head, or at base for a removed file.
function importsOf(model: Model, selected: Selected) {
  const removed = selected.kind === "file" && selected.file.status === "removed";
  const path = selected.kind === "file" ? selected.file.path : selected.neighbour.path;
  // Base links name a renamed file by its old path.
  const own = removed || selected.kind !== "file" ? path : (selected.file.previousPath ?? path);
  const renamed = new Map(model.files.map((file) => [file.previousPath, file.path]));
  const at = removed ? "base" : "head";
  return model.graph[at]
    .filter((edge) => edge.from === (removed ? own : path))
    .map((edge) => (removed ? (renamed.get(edge.to) ?? edge.to) : edge.to));
}

// The files on either side of the selected item in the small graph: changed ones first, then by
// path. `users` is undefined when consumers aren't tracked.
export function around(model: Model, selected: Selected, users: string[] | undefined) {
  const changed = new Set(model.files.map((file) => file.path));
  const order = (paths: string[]) =>
    [...new Set(paths)].toSorted(
      (first, second) =>
        Number(changed.has(second)) - Number(changed.has(first)) || compareUtf8(first, second),
    );
  return { users: users && order(users), imports: order(importsOf(model, selected)) };
}
