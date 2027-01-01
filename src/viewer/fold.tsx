import { type ReactNode, useState } from "react";

// A group that starts folded when the change is large, and opens when what is selected is in it.
export function Fold({
  folds,
  holds,
  selected,
  heading,
  children,
}: {
  folds: boolean;
  holds: boolean;
  selected: string | undefined;
  heading: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Opened once per selection (adjusted while rendering), so the reader can fold it again.
  const [seen, setSeen] = useState<string | undefined>(undefined);
  if (seen !== selected) {
    setSeen(selected);
    if (holds) setOpen(true);
  }
  if (!folds) {
    return (
      <>
        {heading}
        {children}
      </>
    );
  }
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{heading}</summary>
      {children}
    </details>
  );
}
