import { type CodeTab, codeTabs, tabAvailability } from "./code-tabs.ts";
import type { Selected } from "./selection.ts";

const names = { diff: "Diff", base: "Base", head: "Head" } as const;

export function TabBar({
  selected,
  shown,
  onTab,
}: {
  selected: Selected;
  shown: CodeTab | undefined;
  onTab: (tab: CodeTab) => void;
}) {
  const availability = tabAvailability(selected);
  return (
    <div className="code-tabs" role="group" aria-label="Code view">
      {codeTabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={tab === shown}
          disabled={availability[tab] !== undefined}
          title={availability[tab]}
          onClick={() => onTab(tab)}
        >
          {names[tab]}
        </button>
      ))}
    </div>
  );
}
