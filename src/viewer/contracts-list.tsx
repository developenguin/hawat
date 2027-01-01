import type { ContractChange } from "../core/model/change-model.ts";
import { orderContracts } from "./contract-order.ts";
import { Fold } from "./fold.tsx";
import { Row } from "./row.tsx";
import type { SelectProps as Select } from "./selection.ts";
import { StatusIcon } from "./status-icon.tsx";
import { contractMarker } from "./statuses.ts";

function consumerNote({ consumers }: ContractChange) {
  if (consumers === undefined) return "not tracked";
  if (consumers.length === 0) return "no consumers found";
  const left = consumers.filter((consumer) => !consumer.changed).length;
  return `${consumers.length} consumer${consumers.length === 1 ? "" : "s"} · ${left} not changed`;
}

function Card({ contract, selected, onSelect }: { contract: ContractChange } & Select) {
  return (
    <Row
      className="card"
      status={contractMarker[contract.status]}
      breaking={contract.breaking}
      name={contract.name}
      meta={`${contract.kind} · ${contract.breaking ? "Breaking · " : ""}`}
      selected={selected === contract.id}
      onSelect={() => onSelect(contract.id)}
    >
      <span className="note">{consumerNote(contract)}</span>
      {[...new Set(contract.breakingReasons)].map((reason) => (
        <span key={reason} className="note">
          {reason}
        </span>
      ))}
    </Row>
  );
}

type GroupProps = { title: string; folded?: string; contracts: ContractChange[] } & Select;

// `folded` is the heading of a group that starts folded.
function Group({ title, folded, contracts, ...select }: GroupProps) {
  if (contracts.length === 0) return null;
  const byFile = Map.groupBy(contracts, (contract) => contract.path);
  return (
    <section aria-label={title}>
      <Fold
        folds={folded !== undefined}
        holds={contracts.some((contract) => contract.id === select.selected)}
        selected={select.selected}
        heading={
          <h3>
            {title === "Breaking" ? <StatusIcon id="breaking" /> : null}
            {folded ?? `${title} · ${contracts.length}`}
          </h3>
        }
      >
        {[...byFile].map(([path, inFile]) => (
          <div key={path} className="file-card">
            <h4 aria-label={path}>
              <span className="file-name">{path.slice(path.lastIndexOf("/") + 1)}</span>
              <span className="file-folder">{path.slice(0, path.lastIndexOf("/") + 1)}</span>
            </h4>
            <ul>
              {inFile.map((contract) => (
                <Card key={contract.id} contract={contract} {...select} />
              ))}
            </ul>
          </div>
        ))}
      </Fold>
    </section>
  );
}

export function ContractsList({
  contracts,
  folds,
  ...select
}: { contracts: ContractChange[]; folds: boolean } & Select) {
  const { breaking, other } = orderContracts(contracts);
  return (
    <section aria-labelledby="contracts-heading">
      <h2 id="contracts-heading">Contracts · {contracts.length}</h2>
      {contracts.length === 0 ? <p className="empty">No contracts changed</p> : null}
      <Group title="Breaking" contracts={breaking} {...select} />
      <Group
        title="Other changes"
        {...(folds
          ? { folded: `${other.length} other contract${other.length === 1 ? "" : "s"}` }
          : {})}
        contracts={other}
        {...select}
      />
    </section>
  );
}
