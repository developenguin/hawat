Feature: Starting a review

  # Source: 001-facts-only-review — Scenario: Review a PR from Claude Code
  @wip @acceptance
  Scenario: Review a PR from Claude Code
    Given a repository with GitHub PR 42
    When the user runs "/hawat:hawat 42" in Claude Code
    Then a review of PR 42 is written to .hawat/reviews/
    And it opens in the default browser
    And Claude reports the file path

  # Source: 001-facts-only-review — Scenario: Ask in own words
  @wip @acceptance
  Scenario: Ask in own words
    Given a repository with GitHub PR 42
    When the user asks Claude "show me a Hawat review of PR 42"
    Then the same review as for "/hawat:hawat 42" is produced

  # Source: 001-facts-only-review — Scenario: Same result from the terminal
  @wip @acceptance
  Scenario: Same result from the terminal
    Given a repository with GitHub PR 42
    When the user runs "hawat 42" in a terminal
    Then the review file is byte-identical to the one "/hawat:hawat 42" produces

  # Source: 001-facts-only-review — Scenario: PR URL target
  @wip
  Scenario: PR URL target
    When the user runs "hawat https://github.com/owner/repo/pull/42"
    Then the last common commit of PR 42's base branch and head is reviewed against its head commit

  # Source: 001-facts-only-review — Scenario: SHA range target
  @wip
  Scenario: SHA range target
    When the user runs "hawat a1b2c3d..e4f5a6b"
    Then commit a1b2c3d is reviewed against commit e4f5a6b

  # Source: 001-facts-only-review — Scenario: No target reviews current work
  @wip
  Scenario: No target reviews current work
    Given branch "feature" left "master" at commit M
    And "feature" has 2 commits, a staged edit, an unstaged edit and an untracked new file
    When the user runs "hawat"
    Then the review covers the 2 commits, both edits and the new file, compared to M

  # Source: 001-facts-only-review — Scenario: On the base branch
  @wip
  Scenario: On the base branch
    Given the current branch is "master", the base branch
    And there is one unstaged edit
    When the user runs "hawat"
    Then the review covers only the unstaged edit, compared to HEAD

  # Source: 001-facts-only-review — Scenario: Ignored files stay out
  @wip
  Scenario: Ignored files stay out
    Given an untracked file matched by .gitignore
    When the user runs "hawat"
    Then that file does not appear in the review

  # Source: 001-facts-only-review — Scenario: PR commits not yet local
  @wip
  Scenario: PR commits not yet local
    Given PR 42's head commit is not in the local clone
    When the user runs "hawat 42"
    Then Hawat fetches the commits and produces the review
    And the user's branches, HEAD, index, working tree and remote-tracking branches are unchanged

  # Source: 001-facts-only-review — Scenario: Clean restores the repository
  @wip
  Scenario: Clean restores the repository
    Given Hawat has run on several targets
    When the user runs "hawat clean"
    Then no refs, checkouts or files added by Hawat remain
    And the repository's refs and files are identical to before the first run

  # Source: 001-facts-only-review — Scenario: Two reviews at once
  @wip
  Scenario: Two reviews at once
    When "hawat 42" and "hawat 43" run at the same time in the same repository
    Then both reviews are produced
    And each is byte-identical to the review produced by running it alone

  # Source: 001-facts-only-review — design: Store — Scenario: No browser over SSH
  @wip
  Scenario: No browser over SSH
    Given SSH_CONNECTION is set
    When the user runs "hawat 42"
    Then the review is written
    And no browser is opened
    And stderr says "Not opening a browser here (SSH session). Open the file above."

  # Source: 001-facts-only-review — design: Store — Scenario: No browser on request
  @wip
  Scenario: No browser on request
    When the user runs "hawat 42 --no-open"
    Then the review is written and its path printed
    And no browser is opened

  # Source: 001-facts-only-review — design: Resolve — Scenario: Short SHAs and branch names
  @wip
  Scenario: Short SHAs and branch names
    When the user runs "hawat master..feature"
    Then the review header shows the short SHAs of "master" and "feature" with those labels, and the full SHAs on hover
