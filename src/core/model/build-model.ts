import { canonicalJson, shortHash } from "./canonical-json.ts";
import type {
  ChangeModel,
  ContractChange,
  FileChange,
  ImportEdge,
  NeighbourFile,
  Target,
} from "./change-model.ts";

export type ModelInput = {
  hawatVersion: string;
  buildHash: string;
  target: Target;
  files: FileChange[];
  captures: string[];
  neighbours: NeighbourFile[];
  graph: { base: ImportEdge[]; head: ImportEdge[] };
  contracts: ContractChange[];
};

export function buildChangeModel(input: ModelInput): ChangeModel {
  const withoutFingerprint: Omit<ChangeModel, "fingerprint"> = {
    schemaVersion: 1,
    ...input,
  };
  return { ...withoutFingerprint, fingerprint: shortHash(canonicalJson(withoutFingerprint)) };
}
