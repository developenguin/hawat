# 02b validation

Round 1: R3, R4, R24 (PR parts) and all six scenarios pass. Fixed: design and interface-cli now describe the offline `gh auth status` classification and the other logged refinements; tests added for closed PR, not found without repository and exit 3 on other gh failures.

Round 2: two fails fixed. The PR case of a remote without the commit is now in design.md and interface-cli.md; the message names the missing side's commit.

Round 3: all requirements and scenarios pass. Fixed the one minor fail (both missing SHAs named) in interface-cli.
