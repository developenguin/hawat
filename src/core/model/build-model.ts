import { canonicalJson, shortHash } from "./canonical-json.ts";
import type { ChangeModel, FileChange, ImportEdge, NeighbourFile, Target } from "./change-model.ts";

export type ModelInput = {
  hawatVersion: string;
  buildHash: string;
  target: Target;
  files: FileChange[];
  captures: string[];
  neighbours: NeighbourFile[];
  graph: { base: ImportEdge[]; head: ImportEdge[] };
};

export function buildChangeModel(input: ModelInput): ChangeModel {
  const withoutFingerprint: Omit<ChangeModel, "fingerprint"> = {
    schemaVersion: 1,
    ...input,
    contracts: [],
  };
  return { ...withoutFingerprint, fingerprint: shortHash(canonicalJson(withoutFingerprint)) };
}
