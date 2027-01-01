import type { ContractChange } from "../core/model/change-model.ts";
import { compareUtf8 as compare } from "./compare.ts";

const leftBehind = ({ consumers }: ContractChange) =>
  consumers?.some((consumer) => !consumer.changed) ?? false;

const byFile = (first: ContractChange, second: ContractChange) =>
  compare(first.path, second.path) ||
  compare(first.kind, second.kind) ||
  compare(first.name, second.name);

// The order contracts are listed in: breaking apart from the rest, and among those the files
// where something was left behind first. A file's contracts stay together.
export function orderContracts(contracts: ContractChange[]) {
  const breaking = contracts.filter((contract) => contract.breaking);
  const exposed = new Set(breaking.filter(leftBehind).map((contract) => contract.path));
  const later = ({ path }: ContractChange) => (exposed.has(path) ? 0 : 1);
  return {
    breaking: breaking.toSorted(
      (first, second) => later(first) - later(second) || byFile(first, second),
    ),
    other: contracts.filter((contract) => !contract.breaking).toSorted(byFile),
  };
}

// Above this many non-breaking contracts and changed files, both start folded (R4).
const foldAbove = 20;

export const foldsSafeItems = (contracts: ContractChange[], files: number) =>
  contracts.filter((contract) => !contract.breaking).length + files > foldAbove;
