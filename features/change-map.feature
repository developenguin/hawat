Feature: Change map

  # Source: 001-facts-only-review — Scenario: Changed files and neighbours
  Scenario: Changed files and neighbours
    Given a change that modifies "src/cart.ts"
    And "src/checkout.ts" imports "src/cart.ts" and is unchanged
    When the user opens the review
    And opens the full map
    Then the map shows "src/cart.ts" marked changed
    And "src/checkout.ts" as a secondary neighbour connected to it

  # Source: 001-facts-only-review — Scenario: Before and after
  Scenario: Before and after
    Given a change that removes "src/legacy.ts" and adds "src/modern.ts"
    When the user switches the map to base
    Then "src/legacy.ts" and its connections are shown and "src/modern.ts" is not
    When the user switches the map to head
    Then "src/modern.ts" and its connections are shown and "src/legacy.ts" is not

  # Source: 001-facts-only-review — Scenario: Renamed file
  Scenario: Renamed file
    Given a change that moves "src/a.ts" to "src/b.ts" without other edits
    Then the map shows one file marked renamed from "src/a.ts" to "src/b.ts"

  # Source: 001-facts-only-review — Scenario: CSS and HTML connections
  Scenario: CSS and HTML connections
    Given "index.html" links "styles/main.css" which imports "styles/tokens.css"
    And the change modifies "styles/main.css"
    Then the map connects "index.html" to "styles/main.css" and "styles/main.css" to "styles/tokens.css"

  # Source: 001-facts-only-review — Scenario: Entities inside a file
  Scenario: Entities inside a file
    Given a change that adds function "applyDiscount" and changes component "CartRow" in "src/cart.tsx"
    Then the map shows "applyDiscount" as new and "CartRow" as changed inside "src/cart.tsx"

  # Source: 001-facts-only-review — Scenario: Other files are never dropped
  Scenario: Other files are never dropped
    Given a change that modifies "README.md" and "config.yaml"
    Then both appear on the map as changed files without inner structure

  # Source: 001-facts-only-review — interface-viewer: Interactions — Scenario: Toggle keeps positions
  Scenario: Toggle keeps positions
    Given a review where "src/cart.ts" exists at base and head
    When the user switches the map from head to base
    Then "src/cart.ts" stays at the same position

  # Source: 001-facts-only-review — interface-viewer: Interactions — Scenario: Large maps start collapsed
  Scenario: Large maps start collapsed
    Given a review with more than 150 changed files and neighbours
    Then folders start collapsed with their changed-file counts
    And the reader opens Files
    And the Files list shows every changed file

  # Source: 001-facts-only-review — design: Graph — Scenario: Alias imports connect files
  Scenario: Alias imports connect files
    Given tsconfig.json maps "@/*" to "src/*"
    And "src/app.tsx" imports "@/cart" and the change modifies "src/cart.ts"
    Then the map connects "src/app.tsx" to "src/cart.ts"

  # Source: 003-impact-first-review — Scenario: Hide unchanged files
  @wip
  Scenario: Hide unchanged files
    Given the full map
    When the reader hides unchanged files
    Then only changed files and the connections between them show

  # Source: 003-impact-first-review — Scenario: Show unchanged files again
  @wip
  Scenario: Show unchanged files again
    Given they are hidden
    When the reader shows them
    Then the map has the same layout and open folders as before, fitted to the window
