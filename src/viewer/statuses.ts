export type Marker = { id: string; symbol: string; label: string; meaning: string };

// The legend's markers, in the order interface-viewer.md lists them.
export const markers: readonly Marker[] = [
  {
    id: "breaking",
    symbol: "⚠",
    label: "Breaking",
    meaning: "A contract other code may depend on was removed or changed incompatibly.",
  },
  { id: "new", symbol: "+", label: "New", meaning: "Added in this change." },
  { id: "changed", symbol: "~", label: "Changed", meaning: "Exists on both sides and differs." },
  { id: "removed", symbol: "−", label: "Removed", meaning: "Deleted in this change." },
  {
    id: "renamed",
    symbol: "→",
    label: "Renamed",
    meaning: "Moved or renamed with identical content.",
  },
  {
    id: "unchanged",
    symbol: "",
    label: "Unchanged",
    meaning: "Not changed, shown because it imports or is imported by a changed file.",
  },
  {
    id: "local",
    symbol: "◐",
    label: "Local · uncommitted work",
    meaning: "Includes uncommitted work. Others can't reproduce this review from commit SHAs.",
  },
];

export const fingerprintMeaning = "Reviews with the same fingerprint have identical content.";
