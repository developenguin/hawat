# 02a log

- Chunk 02 split into 02a (fetch, clean) and 02b (PRs): 764 lines exceeded `pr.maxAddedLines` (build-plan note: split, keep scenario assignment).
- `not our ref` from a SHA fetch means the remote lacks the commit (also what servers allowing SHA fetches say): reported as "Couldn't find <rev>" (interface-cli: revision not found after fetch). "Doesn't allow fetching by SHA" only for `does not allow request for unadvertised object` and `want … not valid`.
- Default remote for range fetches: current branch's upstream remote, else `origin`; none → "Couldn't find" (design Resolve).
- Clean deletes `refs/hawat/*` in one `update-ref --stdin`; message built from counts so chunk 11 adds review files and the exclude entry (interface-cli Output).
- Fixture origins allow `uploadpack.allowReachableSHA1InWant` (risk.md).
- Deeper-shallow control dropped; risk accepted (user).
- design.md and interface-cli.md updated for the `not our ref` and `error: 403` classification (review R1, R2).
- Uppercase full SHAs are fetched in lowercase (review R5).
