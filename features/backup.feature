@backup
Feature: Back up and restore

  Settings, Data saves everything to one file and restores it after a check
  and a confirmation.

  Scenario: Restore a backup
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    When I back up from Settings, Data
    Then the page says where the backup is
    When I open the "Home" screen
    And I delete the contact "Ada Lovelace"
    And I confirm the deletion
    And I restore the backup
    Then the app restarts and Home lists Ada Lovelace

  Scenario: Refuse a file that is not a backup
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    When I restore a text file
    Then a message says it is not an Allies backup
    When I open the "Home" screen
    Then the contacts list shows "Ada Lovelace"
