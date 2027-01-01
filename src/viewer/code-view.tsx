import type { Range } from "../core/model/change-model.ts";
import { type CodeTab, shownTab, tabContent } from "./code-tabs.ts";
import { DiffView } from "./diff-view.tsx";
import { FileView } from "./file-view.tsx";
import type { Selected } from "./selection.ts";
import { TabBar } from "./tab-bar.tsx";

// The code of a file or neighbour: its diff, clipped to a selected contract or entity, or either
// side in full with `marked` lines brought into view.
export function CodeView({
  selected,
  tab,
  onTab,
  captures,
  marked,
}: {
  selected: Selected;
  tab: CodeTab;
  onTab: (tab: CodeTab) => void;
  captures: readonly string[];
  // Lines to mark per side; a selected contract or entity brings its own.
  marked?: { base?: Range[]; head?: Range[] } | undefined;
}) {
  const shown = shownTab(selected, tab);
  const content = shown === "base" || shown === "head" ? tabContent(selected, shown) : undefined;
  const side = shown === "base" ? "base" : "head";
  const tabs = <TabBar selected={selected} shown={shown} onTab={onTab} />;
  if (selected.kind === "neighbour") {
    return (
      <>
        {tabs}
        {content === undefined ? (
          <p className="empty">Content not included in the review.</p>
        ) : (
          <FileView
            content={content}
            captures={captures}
            marked={marked?.[side]}
            label={`${selected.neighbour.path} in full`}
          />
        )}
      </>
    );
  }
  const { file, contract, entity } = selected;
  const range = contract ?? entity;
  const own = range?.[side];
  return (
    <>
      {tabs}
      {shown === undefined ? (
        <p className="empty">
          {file.kind === "lockfile" ? `+${file.lines.added} −${file.lines.removed} · ` : ""}
          Content not included in the review.
        </p>
      ) : content === undefined ? (
        <DiffView
          file={file}
          captures={captures}
          clipOf={contract === undefined ? "entity" : "contract"}
          {...(range === undefined ? {} : { clip: { base: range.base, head: range.head } })}
        />
      ) : (
        <FileView
          key={shown}
          content={content}
          captures={captures}
          marked={marked === undefined ? own && [own] : marked[side]}
          label={`${file.path} at ${shown}`}
        />
      )}
    </>
  );
}
