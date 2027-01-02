import type { ChangeModel } from "../core/model/change-model.ts";
import { compareUtf8 } from "./compare.ts";
import type { Selected } from "./selection.ts";

type Model = Pick<ChangeModel, "files" | "graph">;

// The import links of one state, a renamed file under its new path on both sides of a link.
function links(model: Model, at: "base" | "head") {
  if (at === "head") return model.graph.head;
  const renamed = new Map(model.files.map((file) => [file.previousPath, file.path]));
  const now = (path: string) => renamed.get(path) ?? path;
  return model.graph.base.map(({ from, to }) => ({ from: now(from), to: now(to) }));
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
  if (selected.kind === "neighbour") {
    // An unchanged file has no consumer list, and may be linked to a file only on one side.
    const both = [...links(model, "base"), ...links(model, "head")];
    const { path } = selected.neighbour;
    return {
      users: order(both.filter((link) => link.to === path).map((link) => link.from)),
      imports: order(both.filter((link) => link.from === path).map((link) => link.to)),
    };
  }
  const { path, status } = selected.file;
  const imports = links(model, status === "removed" ? "base" : "head")
    .filter((link) => link.from === path)
    .map((link) => link.to);
  return { users: users && order(users), imports: order(imports) };
}
