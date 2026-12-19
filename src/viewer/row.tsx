import type { ReactNode } from "react";
import { type MarkerId, marker } from "./statuses.ts";

type RowProps = {
  status: MarkerId;
  // Extra symbols before the status symbol, for a breaking row.
  prefix?: string;
  name: ReactNode;
  meta: ReactNode;
  children?: ReactNode;
};

// A list row: status symbol, name and a visible status label, so colour is never the only signal.
export function Row({ status, prefix = "", name, meta, children }: RowProps) {
  const { symbol, label } = marker(status);
  return (
    <li className={`row status-${status}`}>
      <span className="symbol" aria-hidden="true">
        {prefix}
        {symbol}
      </span>
      <span className="name">{name}</span>
      <span className="meta">
        {meta}
        {label}
      </span>
      {children}
    </li>
  );
}
