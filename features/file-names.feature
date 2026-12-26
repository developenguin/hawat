Feature: File names that aren't valid UTF-8

  # Source: 002-unreadable-file-names — Scenario: New file is included in current work
  @wip
  Scenario: New file is included in current work
    Given a new untracked file named café.txt in Latin-1
    When the user reviews the current work
    Then the review lists "caf\xE9.txt" as new with its content

  # Source: 002-unreadable-file-names — Scenario: Edited file is included in current work
  @wip
  Scenario: Edited file is included in current work
    Given an edited tracked file with an unreadable name
    When the user reviews the current work
    Then it is listed as changed with both versions

  # Source: 002-unreadable-file-names — Scenario: Deleted file is included in current work
  @wip
  Scenario: Deleted file is included in current work
    Given a deleted tracked file with an unreadable name
    When the user reviews the current work
    Then it is listed as removed

  # Source: 002-unreadable-file-names — Scenario: Range includes the file
  @wip
  Scenario: Range includes the file
    Given a range that adds a file with an unreadable name
    When the user reviews the range
    Then it is listed as new with its content

  # Source: 002-unreadable-file-names — Scenario: Supported file in an unreadable folder
  @wip
  Scenario: Supported file in an unreadable folder
    Given a new ".ts" file in a folder with an unreadable name
    When the user reviews the current work
    Then its entities show

  # Source: 002-unreadable-file-names — Scenario: Unchanged link to such a file is not a change
  @wip
  Scenario: Unchanged link to such a file is not a change
    Given a committed link pointing to a file with an unreadable name
    When the user reviews the current work
    Then the link is not listed as changed

  # Source: 002-unreadable-file-names — Scenario: Message uses the coded name
  @wip
  Scenario: Message uses the coded name
    Given a file with an unreadable name that cannot be read
    When the user reviews the current work
    Then the message names it by its coded name

  # Source: 002-unreadable-file-names — Scenario: Two unreadable names stay apart
  @wip
  Scenario: Two unreadable names stay apart
    Given new Latin-1 files é.txt and è.txt
    When the user reviews the current work
    Then they are listed as "\xE9.txt" and "\xE8.txt"

  # Source: 002-unreadable-file-names — Scenario: Coded and literal names stay apart
  @wip
  Scenario: Coded and literal names stay apart
    Given an unreadable é.txt and a file literally named "\xE9.txt"
    When the user reviews the current work
    Then they are listed as "\xE9.txt" and "\\xE9.txt"

  # Source: 002-unreadable-file-names — Scenario: Ordinary changes are unaffected
  @wip
  Scenario: Ordinary changes are unaffected
    Given a change with only ordinary names
    When the user reviews it
    Then the change model matches the one before this change

  # Source: 002-unreadable-file-names — Scenario: Imports and contracts inside an unreadable folder
  @wip
  Scenario: Imports and contracts inside an unreadable folder
    Given two new ".ts" files in a folder with an unreadable name, one importing the other with "./"
    When the user reviews the current work
    Then they are connected and their contracts are listed

  # Source: 002-unreadable-file-names — Scenario: Renamed file
  @wip
  Scenario: Renamed file
    Given a file with an unreadable name is renamed without edits
    When the user reviews the current work
    Then it is listed as renamed

  # Source: 002-unreadable-file-names — Scenario: Import text never matches a coded name
  @wip
  Scenario: Import text never matches a coded name
    Given an import written as './caf\xE9.ts' next to a Latin-1 café.ts
    When the user reviews the current work
    Then the two files are not connected

  # Source: 002-unreadable-file-names — Scenario: Conflict message uses the coded name
  @wip
  Scenario: Conflict message uses the coded name
    Given a file with an unreadable name and an unresolved merge conflict
    When the user reviews the current work
    Then the message names it by its coded name

  # Source: 002-unreadable-file-names — Scenario: Neighbour with an unreadable name
  @wip
  Scenario: Neighbour with an unreadable name
    Given an unchanged file with an unreadable name next to a changed file that connects to it
    When the user reviews the current work
    Then the neighbour shows its coded name

  # Source: 002-unreadable-file-names — Scenario: New link to an unreadable name
  @wip
  Scenario: New link to an unreadable name
    Given a new link to a file with an unreadable name
    When the user reviews it as current work or as a range
    Then it is listed without its target
