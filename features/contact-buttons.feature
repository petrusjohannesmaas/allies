Feature: Contact buttons

  The buttons in Home's panel open the contact's WhatsApp chat or the email
  program. The WhatsApp ones also open a filled-in interaction form.

  Scenario: Call a contact and log it
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    And the contact "Ada Lovelace" has been given the phone "082 123 4567"
    When I open the "Home" screen
    And I click the row "Ada Lovelace"
    And I click "Call" in the panel
    Then "https://wa.me/27821234567" was opened
    And the interaction form is filled in for "Ada Lovelace" with "Call" and today
    When I cancel the interaction form
    Then Home shows and nothing is logged
    When I click "Call" in the panel
    And I describe the interaction as "Planned the launch" and save it
    Then the log has a row reading "Planned the launch"

  Scenario: Email a contact
    Given the app has just started
    And a contact named "Ada Lovelace" exists
    And the contact "Ada Lovelace" has been given the email "ada@example.com"
    When I open the "Home" screen
    And I click the row "Ada Lovelace"
    And I click "Email" in the panel
    Then "mailto:ada@example.com" was opened
