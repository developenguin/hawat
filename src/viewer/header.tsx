import type { ChangeModel, Target } from "../core/model/change-model.ts";

const shortSha = (sha: string) => sha.slice(0, 7);

function RevisionLabel({ revision }: { revision: Target["head"] }) {
  const sha = "sha" in revision ? revision.sha : undefined;
  return (
    <span className="revision" title={sha}>
      <span className="revision-label">{revision.label}</span>
      {sha === undefined ? null : <code>{shortSha(sha)}</code>}
    </span>
  );
}

type HeaderProps = {
  model: ChangeModel;
  legendOpen: boolean;
  onToggleLegend: () => void;
};

export function Header({ model, legendOpen, onToggleLegend }: HeaderProps) {
  const { target, fingerprint } = model;
  return (
    <header className="header">
      <div className="header-line">
        <h1>
          {target.kind === "pull-request" ? (
            <a href={target.url} rel="noreferrer">
              <span className="pr-number">#{target.number}</span> {target.title}
            </a>
          ) : (
            "Review"
          )}
        </h1>
        <span className="revisions">
          <RevisionLabel revision={target.base} />
          <span role="img" aria-label="to">
            →
          </span>
          <RevisionLabel revision={target.head} />
        </span>
        {target.local ? <span className="badge">◐ Local · uncommitted work</span> : null}
      </div>
      <div className="header-line">
        <span className="fingerprint">
          fp <code>{fingerprint}</code>
        </span>
        <button
          type="button"
          aria-expanded={legendOpen}
          aria-controls="legend"
          onClick={onToggleLegend}
        >
          Legend
        </button>
      </div>
    </header>
  );
}
