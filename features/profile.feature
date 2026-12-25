Feature: Profile

  Settings, Profile saves a name, subtitle and picture, and the profile menu
  on Home shows them.

  Scenario: Save a profile
    Given the app has just started
    And I have opened Settings, Profile
    When I save the name "Sam Smith" and the subtitle "Designer"
    And I close and reopen the app
    Then the profile menu shows "Sam Smith", "Designer" and the initials "SS"
