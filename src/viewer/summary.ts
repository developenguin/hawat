import type { ChangeModel } from "../core/model/change-model.ts";
import { orderContracts } from "./contract-order.ts";

const named = 5;

const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

const plural = (count: number) => `${count} breaking change${count === 1 ? "" : "s"}`;

type Contracts = Pick<ChangeModel, "contracts">;

// A piece of the summary: plain text, or the name of a contract the reader can open.
export type Part = string | { id: string; text: string };

// The one-line risk summary (R2): the breaking changes, and which of them have consumers that
// were not changed, in list order.
export function summarize({ contracts }: Contracts): Part[] {
  const { breaking } = orderContracts(contracts);
  if (breaking.length === 0) return ["No breaking changes"];
  const tracked = breaking.filter((contract) => contract.consumers !== undefined);
  const exposed = tracked.flatMap((contract) => {
    const count = contract.consumers?.filter((consumer) => !consumer.changed).length ?? 0;
    return count === 0 ? [] : [{ contract, count }];
  });
  // A default export or a name used twice needs its file; a file name used twice, its path.
  const label = ({ kind, name: plain, path }: (typeof breaking)[number]) => {
    const namesakes = breaking.filter((other) => other.name === plain);
    const twice = namesakes.filter((other) => other.path === path).length > 1;
    const name = twice ? `${kind} ${plain}` : plain;
    if (plain !== "default" && namesakes.length === 1) return name;
    const ambiguous = namesakes.some(
      (other) => other.path !== path && fileName(other.path) === fileName(path),
    );
    return `${name} in ${ambiguous ? path : fileName(path)}`;
  };
  const parts: Part[] = [`⚠ ${plural(breaking.length)}`];
  if (tracked.length > 0) {
    parts.push(` · ${exposed.length} with consumers not changed`);
    for (const [index, { contract, count }] of exposed.slice(0, named).entries()) {
      parts.push(index === 0 ? ": " : ", ", { id: contract.id, text: label(contract) });
      parts.push(` (${count})`);
    }
    if (exposed.length > named) parts.push(`, and ${exposed.length - named} more`);
  }
  const untracked = breaking.length - tracked.length;
  if (untracked > 0) parts.push(` · ${untracked} not tracked`);
  return parts;
}
