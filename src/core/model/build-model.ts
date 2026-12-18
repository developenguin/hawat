import { canonicalJson, shortHash } from "./canonical-json.ts";
import type { ChangeModel, FileChange, Target } from "./change-model.ts";

export type ModelInput = {
  hawatVersion: string;
  buildHash: string;
  target: Target;
  files: FileChange[];
};

export function buildChangeModel(input: ModelInput): ChangeModel {
  const withoutFingerprint: Omit<ChangeModel, "fingerprint"> = {
    schemaVersion: 1,
    ...input,
    neighbours: [],
    graph: { base: [], head: [] },
    contracts: [],
    captures: [],
  };
  return { ...withoutFingerprint, fingerprint: shortHash(canonicalJson(withoutFingerprint)) };
}
