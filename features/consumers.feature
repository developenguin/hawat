Feature: Consumers

  # Source: 003-impact-first-review — Scenario: Consumers not changed first
  @wip
  Scenario: Consumers not changed first
    Given an exported function changed, with one consumer changed and one not
    Then both are listed, the unchanged one first

  # Source: 003-impact-first-review — Scenario: Another name from the same module
  @wip
  Scenario: Another name from the same module
    Given a file that imports another name from the same module
    Then it is not listed as a consumer

  # Source: 003-impact-first-review — Scenario: Re-exported name
  @wip
  Scenario: Re-exported name
    Given a name re-exported through an index file
    Then the final importer is listed

  # Source: 003-impact-first-review — Scenario: Consumers not tracked
  @wip
  Scenario: Consumers not tracked
    Given a changed CSS class
    Then the review says its consumers are not tracked

  # Source: 003-impact-first-review — Scenario: Graph of the selected item
  @wip
  Scenario: Graph of the selected item
    Given a selected contract
    Then the graph shows only its consumers and what its file imports

  # Source: 003-impact-first-review — Scenario: No consumers
  @wip
  Scenario: No consumers
    Given a changed exported function that nothing imports
    When selected
    Then the review says none were found in this repository

  # Source: 003-impact-first-review — Scenario: Whole-module import
  @wip
  Scenario: Whole-module import
    Given a file that imports everything from a changed module
    Then it is listed for each of its contracts

  # Source: 003-impact-first-review — Scenario: Consumers of a changed file
  @wip
  Scenario: Consumers of a changed file
    Given a changed stylesheet linked by a page
    When the file is selected
    Then the page is listed

  # Source: 003-impact-first-review — interface-viewer: Detail — Scenario: Consumer code
  @wip
  Scenario: Consumer code
    Given a selected item with a consumer
    When the reader picks "Show code" on the consumer
    Then that file shows with its import lines marked

  # Source: 003-impact-first-review — interface-viewer: Detail — Scenario: Untracked breaking change in the summary
  @wip
  Scenario: Untracked breaking change in the summary
    Given a change that only removes a CSS class
    Then the summary counts it as not tracked
    And it says nothing about consumers not changed
