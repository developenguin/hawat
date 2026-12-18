Feature: Review output

  # Source: 001-facts-only-review — Scenario: Review is git-ignored without touching .gitignore
  @wip
  Scenario: Review is git-ignored without touching .gitignore
    When the user runs "hawat 42"
    Then "git status" shows no new or modified files
    And .gitignore is unchanged

  # Source: 001-facts-only-review — Scenario: Opens offline elsewhere
  @wip
  Scenario: Opens offline elsewhere
    Given a review file copied to a machine without network, Hawat or the repository
    When it is opened in Firefox
    Then every view and every drill-down works
    And the browser makes no network requests

  # Source: 001-facts-only-review — Scenario: Two machines, same review
  @wip @acceptance
  Scenario: Two machines, same review
    Given two clones of the same repository on different operating systems
    When both run "hawat a1b2c3d..e4f5a6b" with the same Hawat version
    Then the review files are byte-identical
    And both show the same fingerprint

  # Source: 001-facts-only-review — Scenario: Local review is marked
  @wip
  Scenario: Local review is marked
    Given uncommitted changes
    When the user runs "hawat"
    Then the review is marked local
    And running "hawat" again without changes produces an identical file

  # Source: 001-facts-only-review — Scenario: Different change, different fingerprint
  @wip
  Scenario: Different change, different fingerprint
    Given reviews of "a..b" and "a..c" where b and c differ
    Then their fingerprints differ

  # Source: 001-facts-only-review — Scenario: PR header
  @wip
  Scenario: PR header
    When the user opens the review of PR 42
    Then it shows "#42", the PR title, a link to the PR, the base and head SHAs and the fingerprint

  # Source: 001-facts-only-review — Scenario: Markers explained
  @wip
  Scenario: Markers explained
    When the user opens any review
    Then a legend explains new, changed, removed, renamed, breaking and local

  # Source: 001-facts-only-review — Constitution 14 — Scenario: Statuses never rely on colour alone
  @wip
  Scenario: Statuses never rely on colour alone
    Given a review with new, changed, removed, renamed and breaking items
    Then every changed map node and list row shows a symbol and a visible label, every diff line a symbol with its status in the accessible name, and every neighbour the label "Unchanged"
    And the status colours meet the contrast and colour-blind rules in interface-viewer.md

  # Source: 001-facts-only-review — design: Model and fingerprint — Scenario: Retitled PR gets a new fingerprint
  @wip
  Scenario: Retitled PR gets a new fingerprint
    Given a review of PR 42 exists
    When PR 42 is retitled without new commits and the user runs "hawat 42"
    Then a review with a different fingerprint is written
