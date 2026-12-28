Feature: Interactions

  Interactions is one log of calls, video calls, activities, emails and
  messages across every contact, newest first.

  Scenario: Log, filter and delete a message
    Given the app has just started
    And a contact named "Ada Lovelace" has a call "Caught up"
    When I open the "Interactions" screen
    And I add a message "Sent the quote" for "Ada Lovelace" on Interactions
    Then the log has a row reading "Sent the quote"
    And the log has a row reading "Caught up"
    When I pick the "Messages" chip
    Then the log shows only "Sent the quote"
    When I delete "Sent the quote" from the log and confirm
    Then the log is empty
