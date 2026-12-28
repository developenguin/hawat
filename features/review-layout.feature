Feature: Review layout

  # Source: 003-impact-first-review — Scenario: Contracts and files told apart
  @wip
  Scenario: Contracts and files told apart
    Given changed contracts and files
    Then breaking contracts come first and contracts look different from files

  # Source: 003-impact-first-review — Scenario: Large change folds safe items
  @wip
  Scenario: Large change folds safe items
    Given 25 non-breaking items and one breaking contract
    Then the breaking one shows and the rest are folded

  # Source: 003-impact-first-review — Scenario: Code only on request
  @wip
  Scenario: Code only on request
    Given a selected item
    Then no code shows until the reader opens it

  # Source: 003-impact-first-review — Scenario: Full map on request
  @wip
  Scenario: Full map on request
    Given any review
    When the reader opens the full map
    Then it shows as in spec 001

  # Source: 003-impact-first-review — Scenario: Every changed file reachable
  @wip
  Scenario: Every changed file reachable
    Given a change with a changed image and lockfile
    Then both are reachable
