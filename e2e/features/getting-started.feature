Feature: Getting started
  A new account starts empty and is set up from the Habits page.

  Scenario: A first habit shows up on Today
    Given I sign up
    When I add the category "Health"
    And I add the habit "Vitamins" in "Health"
    And I go to "Today"
    Then "Vitamins" is not done
    And the "SaveHabit" trace reaches the database through "CreateHabit"
