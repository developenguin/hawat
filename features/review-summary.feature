Feature: Review summary

  # Source: 003-impact-first-review — Scenario: Intent first
  @wip
  Scenario: Intent first
    Given a PR with a title and description
    When reviewed
    Then both show first, formatted

  # Source: 003-impact-first-review — Scenario: Image in description
  @wip
  Scenario: Image in description
    Given a description with an image link
    When the review is opened
    Then nothing is loaded from the network

  # Source: 003-impact-first-review — Scenario: No intent for a range
  @wip
  Scenario: No intent for a range
    Given a range
    When reviewed
    Then no intent section shows and the risk summary comes first

  # Source: 003-impact-first-review — Scenario: Breaking changes with changed consumers
  @wip
  Scenario: Breaking changes with changed consumers
    Given one breaking change whose consumers were all changed
    Then the summary says 1 breaking, 0 with consumers not changed

  # Source: 003-impact-first-review — Scenario: No breaking changes
  @wip
  Scenario: No breaking changes
    Given no breaking change
    Then the summary says there are none

  # Source: 003-impact-first-review — Scenario: Edited description changes the fingerprint
  @wip
  Scenario: Edited description changes the fingerprint
    Given the same PR with an edited description
    Then the fingerprint differs

  # Source: 003-impact-first-review — interface-viewer: Layout — Scenario: Unsafe links in a description
  @wip
  Scenario: Unsafe links in a description
    Given a description with a relative link
    Then it shows as text followed by the address

  # Source: 003-impact-first-review — Scenario: Breaking change with a consumer not changed
  @wip
  Scenario: Breaking change with a consumer not changed
    Given one breaking change with a consumer that was not changed
    Then the summary says 1 breaking, 1 with consumers not changed, and names the contract
