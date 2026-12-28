Feature: Contact files

  Import adds the new contacts from a vCard file, and Export writes every
  contact to one.

  Scenario: Import contacts and export them again
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    When I open the "Home" screen
    And I import a contact file with "Ada Lovelace" and "Grace Hopper"
    Then Home says 1 added and 1 skipped
    And Home lists the contacts "Ada Lovelace" and "Grace Hopper"
    When I export the contacts
    Then the saved contact file holds "Ada Lovelace" and "Grace Hopper"
