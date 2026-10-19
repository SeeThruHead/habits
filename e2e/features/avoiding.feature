Feature: Avoiding a habit
  An avoided habit is clean until you tap it, and a tap records a slip.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I avoid "Candy" in "Health"

  Scenario: An avoided habit starts clean
    Then "Candy" shows "Clean"

  Scenario: A tap records a slip
    When I tap "Candy"
    Then "Candy" shows "Slipped"
    And the "Tap" trace reaches the database through "LogHabit"
