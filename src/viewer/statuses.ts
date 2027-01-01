export type MarkerId =
  "breaking" | "new" | "changed" | "removed" | "renamed" | "unchanged" | "local";
export type Marker = { id: MarkerId; symbol: string; label: string; meaning: string };

// The legend's markers, in the order interface-viewer.md lists them.
export const markers: readonly Marker[] = [
  {
    id: "breaking",
    symbol: "⚠",
    label: "Breaking",
    meaning: "A contract other code may depend on was removed or changed incompatibly.",
  },
  { id: "new", symbol: "+", label: "New", meaning: "Added in this change." },
  {
    id: "changed",
    symbol: "~",
    label: "Changed",
    meaning:
      "Exists on both sides and differs. A changed consumer is not necessarily updated to match.",
  },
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
    meaning:
      "Not changed, shown because it uses or is used by a changed file, directly or through a re-export.",
  },
  {
    id: "local",
    symbol: "◐",
    label: "Local · uncommitted work",
    meaning: "Includes uncommitted work. Others can't reproduce this review from commit SHAs.",
  },
];

// A contract's status as the marker that shows it.
export const contractMarker = { added: "new", removed: "removed", changed: "changed" } as const;

const byId = new Map(markers.map((entry) => [entry.id, entry]));

export function marker(id: MarkerId): Marker {
  const found = byId.get(id);
  if (found === undefined) throw new Error(`No marker ${id}`);
  return found;
}

export const fingerprintMeaning = "Reviews with the same fingerprint have identical content.";
