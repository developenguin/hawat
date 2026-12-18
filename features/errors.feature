Feature: Errors

  # Source: 001-facts-only-review — Scenario: Not a repository
  @wip
  Scenario: Not a repository
    When the user runs "hawat" outside a git repository
    Then Hawat stops with a message that the folder is not a git repository

  # Source: 001-facts-only-review — Scenario: Unknown PR
  @wip
  Scenario: Unknown PR
    When the user runs "hawat 99999" and PR 99999 does not exist
    Then Hawat stops with a message that PR 99999 was not found

  # Source: 001-facts-only-review — Scenario: gh missing
  @wip
  Scenario: gh missing
    Given "gh" is not installed
    When the user runs "hawat 42"
    Then Hawat stops with a message that PR targets need the GitHub CLI, and that a SHA range works without it

  # Source: 001-facts-only-review — Scenario: Offline fetch
  @wip
  Scenario: Offline fetch
    Given PR 42's commits are not local and the remote is unreachable
    When the user runs "hawat 42"
    Then Hawat stops with a message that it could not reach the remote

  # Source: 001-facts-only-review — Scenario: Nothing to review
  @wip
  Scenario: Nothing to review
    Given the current branch has no commits since its base and no uncommitted changes
    When the user runs "hawat"
    Then Hawat stops with a message that there are no changes to review

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: PR from another repository
  @wip
  Scenario: PR from another repository
    Given no remote points to "other/repo"
    When the user runs "hawat https://github.com/other/repo/pull/7"
    Then Hawat stops with a message that the PR belongs to "other/repo", which no remote points to

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: Default branch unknown
  @wip
  Scenario: Default branch unknown
    Given "origin/HEAD" is not set
    When the user runs "hawat" on branch "feature"
    Then Hawat stops with a message suggesting "git remote set-head origin --auto"

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: Invalid target
  @wip
  Scenario: Invalid target
    When the user runs "hawat banana"
    Then Hawat stops with exit code 2 and a message listing the valid target forms

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: gh not signed in
  @wip
  Scenario: gh not signed in
    Given "gh" is installed but not signed in
    When the user runs "hawat 42"
    Then Hawat stops with a message to run "gh auth login", and that a range works without it

  # Source: 001-facts-only-review — design: Resolve — Scenario: Unknown revision in a range
  @wip
  Scenario: Unknown revision in a range
    When the user runs "hawat master..no-such-branch"
    Then Hawat stops with a message that "no-such-branch" couldn't be found

  # Source: 001-facts-only-review — design: Resolve — Scenario: Missing range commit is fetched
  @wip
  Scenario: Missing range commit is fetched
    Given commit <full SHA X> exists on origin but not in the local clone
    When the user runs "hawat <full SHA A>..<full SHA X>"
    Then Hawat fetches it and produces the review
    And the user's branches and remote-tracking branches are unchanged

  # Source: 001-facts-only-review — design: Changes — Scenario: Range with no differences
  @wip
  Scenario: Range with no differences
    When the user runs "hawat a1b2c3d..a1b2c3d"
    Then Hawat stops with a message that there are no changes to review

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: No common history
  @wip
  Scenario: No common history
    Given branch "orphan" shares no history with "master"
    When the user runs "hawat master...orphan"
    Then Hawat stops with a message that they share no history

  # Source: 001-facts-only-review — design: Resolve — Scenario: Short SHA not in the clone
  @wip
  Scenario: Short SHA not in the clone
    Given no local commit starts with "e4f5a6b"
    When the user runs "hawat a1b2c3d..e4f5a6b"
    Then Hawat stops with a message that "e4f5a6b" couldn't be found

  # Source: 001-facts-only-review — interface-cli: Messages — Scenario: Merged PR
  @wip
  Scenario: Merged PR
    Given PR 41 is merged
    When the user runs "hawat 41"
    Then Hawat stops with a message that only open PRs can be reviewed, suggesting the range form
