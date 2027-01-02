Feature: Code drill-down

  # Source: 001-facts-only-review — Scenario: From contract to code
  Scenario: From contract to code
    Given the contracts list shows "CartRow" as changed
    When the user selects "CartRow"
    And opens its code
    Then the diff of "CartRow" is shown
    And the user can view "src/cart.tsx" in full at base and at head

  # Source: 001-facts-only-review — Scenario: Neighbour content
  Scenario: Neighbour content
    When the user selects unchanged neighbour "src/checkout.ts"
    And opens its code
    Then its full content at head is shown

  # Source: 001-facts-only-review — Scenario: Lockfile not inlined
  Scenario: Lockfile not inlined
    Given a change that adds 812 and removes 40 lines in "pnpm-lock.yaml"
    Then "pnpm-lock.yaml" is listed as changed with "+812 −40"
    And its content is not in the review file

  # Source: 001-facts-only-review — Scenario: Binary file
  Scenario: Binary file
    Given a change that replaces "logo.png"
    Then "logo.png" is listed as changed without content

  # Source: 001-facts-only-review — Scenario: Unparseable file
  Scenario: Unparseable file
    Given "src/broken.ts" at head contains a syntax error
    Then "src/broken.ts" appears without inner structure, with a note that it could not be parsed
    And its text diff is available
    And the rest of the review is complete

  # Source: 001-facts-only-review — interface-viewer: Interactions — Scenario: Removed file opens base
  Scenario: Removed file opens base
    Given the map shows head
    When the user selects removed file "src/legacy.ts" in the Files list
    And opens its code
    Then the map switches to base and the code pane shows the diff of "src/legacy.ts" with every line removed
