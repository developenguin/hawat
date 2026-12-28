# 003: Risk

| Hazard | Likelihood | Control | Proof |
|---|---|---|---|
| A consumer is missed and the reader thinks a change is safe | Medium | Wording "none found", never "unused"; re-exports followed; limits in README | Unit tests per import form; "Re-exported name" scenario |
| "Changed" only means the file changed, so a broken consumer can look handled | Medium | Say so in the legend and README | Legend test |
| Text in a PR description runs or loads something | Low | Raw HTML shown as text, no images, link schemes limited | "Image in description" scenario; unit test with script, comment, raw HTML, image and `javascript:` link |
| A widening rule hides a real break | Low | Parameters only, exact union members | Three R9 scenarios |
| A large repository makes reviews slow or big | Low | One pass over parsed imports; extra neighbours only for consumers; stop and ask if over the 5 MB budget | `pnpm test:perf` with a fixture where 100 files import through one index file |
| Something reachable today gets lost in the new layout | Medium | R10; existing viewer tests adapted, not deleted | Drill-down and R10 scenarios |
