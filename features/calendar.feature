Feature: Calendar

  Calendar is a month grid that starts on Monday, with every birthday,
  reminder and mission due date on its day.

  Scenario: Open a birthday next month and come back
    Given the app has just started
    And a contact named "Ada Lovelace" has a birthday on the 15th of next month
    When I open the "Calendar" screen
    And I click Next on the Calendar
    Then the birthday of "Ada Lovelace" shows on the 15th of next month
    When I click the birthday of "Ada Lovelace" on the Calendar
    Then the contact page is for "Ada Lovelace"
    When I go back to the Calendar
    Then the Calendar shows next month
