Feature: Follow-ups

  The bell on Home lists every reminder, birthday and mission that is due and
  not marked as done, and has a dot while there is one.

  Scenario: Work through the bell
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    And "Ada Lovelace" has a reminder "Send the photos" due yesterday
    And "Ada Lovelace" has a mission "Send the quote" due today
    When I open the "Home" screen
    Then the bell has a dot
    When I open the bell
    And I click "Send the quote" in the bell
    Then the mission "Send the quote" opens
    When I go back from the mission
    And I open the bell
    And I mark "Send the photos" as done in the bell
    And I mark "Send the quote" as done in the bell
    Then the bell reads "Nothing to follow up"
    And the bell has no dot
