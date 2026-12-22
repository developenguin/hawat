import { useEffect, useState } from "react";
import type { ChangeModel } from "../core/model/change-model.ts";
import { Header } from "./header.tsx";
import { Legend } from "./legend.tsx";

export function App({ model }: { model: ChangeModel }) {
  const [legendOpen, setLegendOpen] = useState(false);
  useEffect(() => {
    document.title = `Hawat review ${model.fingerprint}`;
  }, [model.fingerprint]);
  useEffect(() => {
    if (!legendOpen) return undefined;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLegendOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [legendOpen]);
  return (
    <>
      <Header
        model={model}
        legendOpen={legendOpen}
        onToggleLegend={() => setLegendOpen((open) => !open)}
      />
      {legendOpen ? <Legend /> : null}
      <main className="panes">
        <nav className="pane" aria-label="Contracts and files">
          <h2>Contracts · {model.contracts.length}</h2>
          <h2>Files · {model.files.length}</h2>
        </nav>
        <section className="pane" aria-label="Change map">
          <h2>Map</h2>
        </section>
        <section className="pane" aria-label="Code">
          <h2>Code</h2>
        </section>
      </main>
    </>
  );
}
