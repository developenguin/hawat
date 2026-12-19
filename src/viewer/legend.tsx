import { fingerprintMeaning, markers } from "./statuses.ts";

export function Legend() {
  return (
    <section id="legend" className="legend" aria-label="Legend">
      <dl>
        {markers.map((marker) => (
          <div key={marker.id} className="legend-row">
            <dt>
              <span className={`swatch status-${marker.id}`} aria-hidden="true">
                {marker.symbol}
              </span>
              <span className={marker.id === "removed" ? "struck" : undefined}>{marker.label}</span>
            </dt>
            <dd>{marker.meaning}</dd>
          </div>
        ))}
        <div className="legend-row">
          <dt>Fingerprint</dt>
          <dd>{fingerprintMeaning}</dd>
        </div>
      </dl>
    </section>
  );
}
