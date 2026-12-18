# 0008: React and dagre for the viewer

Status: accepted

## Context
The viewer is a self-contained HTML file (ADR 0002) with three synced panes and a graph. Graph layout must be deterministic. ELK is EPL-2.0/GPL.

## Decision
- React and react-dom, bundled with Vite into one script and one stylesheet that the renderer inlines.
- @dagrejs/dagre for graph layout, run in the browser.

## Consequences
- About 60 KB gzipped per review file for React.
- dagre is layered layout only; other layouts need another library.
- The viewer bundle is built at install (`pnpm install`), from pinned versions.
