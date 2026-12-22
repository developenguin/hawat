import type { ChangeModel, ContractChange, FileChange } from "../core/model/change-model.ts";

export type Selection = { kind: "file"; path: string } | { kind: "contract"; id: string };

// What a list needs to show and change the selection.
export type SelectProps = {
  selection: Selection | undefined;
  onSelect: (selection: Selection) => void;
};

export type Selected = { file: FileChange; contract?: ContractChange };

// What a selection points at; a selection of something the model doesn't hold shows nothing.
export function resolveSelection(
  model: Pick<ChangeModel, "files" | "contracts">,
  selection: Selection | undefined,
): Selected | undefined {
  if (selection === undefined) return undefined;
  if (selection.kind === "file") {
    const file = model.files.find((candidate) => candidate.path === selection.path);
    return file === undefined ? undefined : { file };
  }
  const contract = model.contracts.find((candidate) => candidate.id === selection.id);
  // A removed contract of a renamed file is listed under the file's old path.
  const file = model.files.find(
    (candidate) => candidate.path === contract?.path || candidate.previousPath === contract?.path,
  );
  return contract === undefined || file === undefined ? undefined : { file, contract };
}
