import type { ReactNode } from "react";
import { type MarkerId, marker } from "./statuses.ts";

type RowProps = {
  status: MarkerId;
  // Extra symbols before the status symbol, for a breaking row.
  prefix?: string;
  name: ReactNode;
  meta: ReactNode;
  // Rows that can be selected show their name as a button.
  onSelect?: () => void;
  selected?: boolean;
  children?: ReactNode;
};

// A list row: status symbol, name and a visible status label, so colour is never the only signal.
export function Row({
  status,
  prefix = "",
  name,
  meta,
  onSelect,
  selected = false,
  children,
}: RowProps) {
  const { symbol, label } = marker(status);
  return (
    <li className={`row status-${status}${selected ? " selected" : ""}`}>
      <span className="symbol" aria-hidden="true">
        {prefix}
        {symbol}
      </span>
      <span className="name">
        {onSelect === undefined ? (
          name
        ) : (
          <button type="button" className="row-select" aria-current={selected} onClick={onSelect}>
            {name}
          </button>
        )}
      </span>
      <span className="meta">
        {meta}
        {label}
      </span>
      {children}
    </li>
  );
}
