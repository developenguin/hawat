export function LoadFailure({ error }: { error: unknown }) {
  return (
    <main className="load-failure">
      <h1>This review can't be opened</h1>
      <p>The file may be damaged, or this browser may be too old.</p>
      <p>Try a current version of Chrome or Firefox, or make the review again with hawat.</p>
      <pre>{String(error)}</pre>
      <blockquote>
        <p>“You do not withhold information or computation lines from a Mentat.”</p>
        <footer>Thufir Hawat, in Frank Herbert’s Dune</footer>
      </blockquote>
    </main>
  );
}
