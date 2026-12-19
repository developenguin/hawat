---
name: hawat
description: Generate a Hawat review of a GitHub PR, a commit range or the current work and open it in the browser. Use when the user asks for a Hawat review ("show me a Hawat review of PR 42", "hawat my branch") or wants to clean up what Hawat added to a repository.
argument-hint: "[PR number, PR URL, range] | clean"
allowed-tools: Bash(hawat:*)
---

# Hawat

Run the `hawat` command line tool and report its result. It does all the work.

1. Map the request to one call:
   - `hawat 42` or `hawat https://github.com/<owner>/<repo>/pull/42`: a PR mentioned by number or URL.
   - `hawat <rev>..<rev>` or `hawat <rev>...<rev>`: two revisions the user names.
   - `hawat`: "my branch", "my work", "my changes", or no target.
   - `hawat clean`: the user asks to remove what Hawat added to the repository.
   - Arguments given with the command: $ARGUMENTS
   - The request is ambiguous: ask which PR or range.
2. Run it with Bash. Do not pass `--no-open`: Hawat decides itself whether a browser can open.
3. Exit 0: reply with stdout (the review path, or the summary of `hawat clean`), and stderr's "Not opening a browser here" or "Couldn't open a browser" line if there is one. Nothing else: no summary of the change.
4. Any other exit code: relay the message as it is.
5. `hawat` not found: tell the user to run `pnpm link --global` in their Hawat clone.
