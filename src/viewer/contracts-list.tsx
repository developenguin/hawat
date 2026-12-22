import type { ContractChange } from "../core/model/change-model.ts";
import { Row } from "./row.tsx";
import type { SelectProps as Select } from "./selection.ts";
import { contractMarker } from "./statuses.ts";

function Group({
  title,
  contracts,
  selection,
  onSelect,
}: { title: string; contracts: ContractChange[] } & Select) {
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
                status={contractMarker[contract.status]}
                prefix={contract.breaking ? "⚠ " : ""}
                name={contract.name}
                meta={`${contract.kind} · ${contract.breaking ? "Breaking · " : ""}`}
                selected={selection?.kind === "contract" && selection.id === contract.id}
                onSelect={() => onSelect({ kind: "contract", id: contract.id })}
              />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export function ContractsList({ contracts, ...select }: { contracts: ContractChange[] } & Select) {
  return (
    <section aria-labelledby="contracts-heading">
      <h2 id="contracts-heading">Contracts · {contracts.length}</h2>
      {contracts.length === 0 ? <p className="empty">No contracts changed</p> : null}
      <Group
        title="⚠ Breaking"
        contracts={contracts.filter((contract) => contract.breaking)}
        {...select}
      />
      <Group
        title="Other changes"
        contracts={contracts.filter((contract) => !contract.breaking)}
        {...select}
      />
    </section>
  );
}
