import { canonicalJson, shortHash } from "./canonical-json.ts";
import type { ChangeModel, FileChange, Target } from "./change-model.ts";

export type ModelInput = {
  hawatVersion: string;
  buildHash: string;
  target: Target;
  files: FileChange[];
  captures: string[];
};

export function buildChangeModel(input: ModelInput): ChangeModel {
  const withoutFingerprint: Omit<ChangeModel, "fingerprint"> = {
    schemaVersion: 1,
    ...input,
    neighbours: [],
    graph: { base: [], head: [] },
    contracts: [],
  };
  return { ...withoutFingerprint, fingerprint: shortHash(canonicalJson(withoutFingerprint)) };
}
