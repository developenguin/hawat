import type { ContractChange } from "../core/model/change-model.ts";
import { Row } from "./row.tsx";

const contractStatus = { added: "new", removed: "removed", changed: "changed" } as const;

function Group({ title, contracts }: { title: string; contracts: ContractChange[] }) {
  if (contracts.length === 0) return null;
  const byFile = Map.groupBy(contracts, (contract) => contract.path);
  return (
    <section aria-label={title}>
      <h3>
        {title} · {contracts.length}
      </h3>
      {[...byFile].map(([path, inFile]) => (
        <div key={path}>
          <h4 className="path">{path}</h4>
          <ul>
            {inFile.map((contract) => (
              <Row
                key={contract.id}
                status={contractStatus[contract.status]}
                prefix={contract.breaking ? "⚠ " : ""}
                name={contract.name}
                meta={`${contract.kind} · ${contract.breaking ? "Breaking · " : ""}`}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function ContractsList({ contracts }: { contracts: ContractChange[] }) {
  return (
    <section aria-labelledby="contracts-heading">
      <h2 id="contracts-heading">Contracts · {contracts.length}</h2>
      {contracts.length === 0 ? <p className="empty">No contracts changed</p> : null}
      <Group title="⚠ Breaking" contracts={contracts.filter((contract) => contract.breaking)} />
      <Group title="Other changes" contracts={contracts.filter((contract) => !contract.breaking)} />
    </section>
  );
}
