import { StatusIcon } from "./status-icon.tsx";
import { fingerprintMeaning, markers } from "./statuses.ts";

export function Legend() {
  return (
    <section id="legend" className="legend" aria-label="Legend">
      <dl>
        {markers.map((marker) => (
          <div key={marker.id} className="legend-row">
            <dt>
              <span className="swatch" aria-hidden="true">
                {marker.id === "local" || marker.id === "unchanged" ? (
                  marker.symbol
                ) : (
                  <StatusIcon id={marker.id} />
                )}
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
