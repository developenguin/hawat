Feature: Contracts

  # Source: 001-facts-only-review — Scenario: Breaking change listed first
  Scenario: Breaking change listed first
    Given a change that removes exported function "formatPrice"
    And adds exported function "formatCurrency"
    Then the contracts list shows "formatPrice" as removed and breaking, first
    And "formatCurrency" as added

  # Source: 001-facts-only-review — Scenario: Required prop added
  Scenario: Required prop added
    Given component "CartRow" gains required prop "currency"
    Then "CartRow" is listed as breaking with its props before and after

  # Source: 001-facts-only-review — Scenario: Optional prop added
  Scenario: Optional prop added
    Given component "CartRow" gains optional prop "compact"
    Then "CartRow" is listed as changed, not breaking

  # Source: 001-facts-only-review — Scenario: Server endpoint path changed
  Scenario: Server endpoint path changed
    Given a Hono route "app.get('/api/cart', …)" changes to "app.get('/api/basket', …)"
    Then "GET /api/cart" is listed as removed and breaking
    And "GET /api/basket" as added

  # Source: 001-facts-only-review — Scenario: RTK Query endpoint removed
  Scenario: RTK Query endpoint removed
    Given endpoint "getCart" is removed from a createApi definition
    Then "getCart" is listed as removed and breaking

  # Source: 001-facts-only-review — Scenario: React Router route added
  Scenario: React Router route added
    Given a route object with path "/orders/:id" is added
    Then route "/orders/:id" is listed as added, not breaking

  # Source: 001-facts-only-review — Scenario: CSS selector removed
  Scenario: CSS selector removed
    Given a change that removes ".cart-row--active" from "styles/cart.css"
    Then ".cart-row--active" is listed as removed and breaking

  # Source: 001-facts-only-review — Scenario: No contract changes
  Scenario: No contract changes
    Given a change that only edits a function body
    Then the contracts list says no contracts changed

  # Source: 001-facts-only-review — interface-change-model: Endpoints and routes — Scenario: Nested React Router paths are joined
  Scenario: Nested React Router paths are joined
    Given a route object with path "/orders" and child path ":id" is added
    Then route "/orders/:id" is listed as added

  # Source: 001-facts-only-review — interface-change-model: Breaking — Scenario: Unannotated return types are not compared
  Scenario: Unannotated return types are not compared
    Given exported function "total" has no return type annotation at base or head
    And its body changes so it returns a different type
    Then "total" is not listed as a changed contract

  # Source: 001-facts-only-review — interface-change-model: Breaking — Scenario: RTK Query endpoint kind changed
  Scenario: RTK Query endpoint kind changed
    Given endpoint "getCart" changes from builder.query to builder.mutation
    Then "getCart" is listed as changed and breaking with reason "kind changed"

  # Source: 001-facts-only-review — interface-change-model: Contract rules — Scenario: HTML and CSS names
  Scenario: HTML and CSS names
    Given a change that removes id "checkout-form" from "index.html"
    And renames custom property "--cart-gap" to "--cart-spacing"
    And removes keyframes "pulse"
    Then "#checkout-form", "--cart-gap" and "pulse" are listed as removed and breaking
    And "--cart-spacing" as added

  # Source: 003-impact-first-review — Scenario: Widened parameter
  @wip
  Scenario: Widened parameter
    Given an exported function's parameter changes from `string` to `string | Buffer`
    Then it is not breaking

  # Source: 003-impact-first-review — Scenario: Widened interface member
  @wip
  Scenario: Widened interface member
    Given an exported interface member changes the same way
    Then it is breaking

  # Source: 003-impact-first-review — Scenario: Narrowed parameter
  @wip
  Scenario: Narrowed parameter
    Given a parameter changes from `string | Buffer` to `string`
    Then it is breaking

  # Source: 003-impact-first-review — Scenario: Widened method parameter
  @wip
  Scenario: Widened method parameter
    Given an exported class method's parameter changes from `string` to `string | Buffer`
    Then it is not breaking
