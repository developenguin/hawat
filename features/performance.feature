Feature: Performance

  # Source: 001-facts-only-review — Scenario: 100-file change
  @wip @acceptance
  Scenario: 100-file change
    Given a repository of about 2,000 files with all commits local
    And a change of 100 changed files
    When the user runs "hawat <base>..<head>" on a laptop with 4 cores, 16 GB memory and an SSD
    Then the review is written within 30 seconds
