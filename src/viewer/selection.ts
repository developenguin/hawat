import type {
  ChangeModel,
  ContractChange,
  EntityChange,
  FileChange,
  NeighbourFile,
} from "../core/model/change-model.ts";

// A selection is the id of what is selected: a changed file's path, a contract's id, an entity's
// id, or an unchanged neighbour's path.
export type SelectProps = {
  selected: string | undefined;
  onSelect: (id: string) => void;
};

export type Selected =
  | { kind: "file"; file: FileChange; entity?: EntityChange; contract?: ContractChange }
  | { kind: "neighbour"; neighbour: NeighbourFile };

type Selectable = Pick<ChangeModel, "files" | "contracts" | "neighbours">;

// What an id points at; an id the model doesn't hold points at nothing.
export function resolveSelection(model: Selectable, id: string | undefined): Selected | undefined {
  if (id === undefined) return undefined;
  const file = model.files.find((candidate) => candidate.path === id);
  if (file !== undefined) return { kind: "file", file };
  const contract = model.contracts.find((candidate) => candidate.id === id);
  if (contract !== undefined) {
    // A removed contract of a renamed file is listed under the file's old path.
    const owner = model.files.find(
      (candidate) => candidate.path === contract.path || candidate.previousPath === contract.path,
    );
    if (owner === undefined) return undefined;
    const entity = owner.entities.find((candidate) => candidate.id === contract.entityId);
    return { kind: "file", file: owner, contract, ...(entity === undefined ? {} : { entity }) };
  }
  for (const owner of model.files) {
    const entity = owner.entities.find((candidate) => candidate.id === id);
    if (entity !== undefined) return { kind: "file", file: owner, entity };
  }
  const neighbour = model.neighbours.find((candidate) => candidate.path === id);
  return neighbour === undefined ? undefined : { kind: "neighbour", neighbour };
}

// The file or neighbour a selection is drawn on in the map, and the entity row inside it.
export function mapTarget(selected: Selected): { node: string; entity?: string } {
  if (selected.kind === "neighbour") return { node: selected.neighbour.path };
  const { file, entity } = selected;
  return { node: file.path, ...(entity === undefined ? {} : { entity: entity.id }) };
}
