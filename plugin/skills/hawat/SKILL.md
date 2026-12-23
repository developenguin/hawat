---
name: hawat
description: Make a Hawat review of a GitHub pull request, a range of commits or the current work, and open it in the browser. Use when the user asks for a Hawat review ("show me a Hawat review of PR 42", "hawat my branch") or wants to remove what Hawat added to a repository.
argument-hint: "[PR number, PR URL, range] | clean"
allowed-tools: Bash(hawat:*)
---

# Hawat

Run the `hawat` command and report what it says. It does all the work.

1. Choose one command for the request:
   - `hawat 42` or `hawat https://github.com/<owner>/<repo>/pull/42`: a pull request named by number or link.
   - `hawat <a>..<b>` or `hawat <a>...<b>`: two branches, tags or commits the user names.
   - `hawat`: "my branch", "my work", "my changes", or no target at all.
   - `hawat clean`: the user wants to remove what Hawat added to the repository.
   - Arguments typed after the command: $ARGUMENTS
   - If the request could mean more than one of these, ask which pull request or range the user means.
2. Run it with Bash. Do not add `--no-open`: Hawat decides itself whether a browser can open.
3. If it finishes without a problem (exit code 0): reply with what it printed (the path of the review, or the summary of `hawat clean`). If it also printed a line starting "Not opening a browser here" or "Couldn't open a browser", include that line. Add nothing else, and do not summarise the change.
4. If it ends with any other exit code: repeat its message exactly as it is.
5. If the `hawat` command isn't found: tell the user to run `pnpm add --global .` in their copy of Hawat.
