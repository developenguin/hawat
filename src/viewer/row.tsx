import type { ReactNode } from "react";
import { StatusIcon } from "./status-icon.tsx";
import { type MarkerId, marker } from "./statuses.ts";

type RowProps = {
  status: MarkerId;
  breaking?: boolean;
  name: ReactNode;
  meta: ReactNode;
  // Rows that can be selected show their name as a button.
  onSelect?: () => void;
  selected?: boolean;
  className?: string;
  children?: ReactNode;
};

// A list row: status icon, name and a visible status label, so colour is never the only signal.
export function Row({
  status,
  breaking = false,
  name,
  meta,
  onSelect,
  selected = false,
  className,
  children,
}: RowProps) {
  const { label } = marker(status);
  return (
    <li
      className={`row status-${status}${selected ? " selected" : ""}${className === undefined ? "" : ` ${className}`}`}
    >
      <span className="symbol" aria-hidden="true">
        {breaking ? <StatusIcon id="breaking" /> : null}
        <StatusIcon id={status} />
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
