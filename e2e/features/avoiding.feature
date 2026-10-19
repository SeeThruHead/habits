Feature: Avoiding a habit
  An avoided habit is clean until you tap it, a tap records a slip,
  and it keeps a streak of clean days counted from when it was tracked.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I avoid "Candy" in "Health"

  Scenario: An avoided habit starts clean
    Then "Candy" shows "Clean"

  Scenario: A tap records a slip
    When I tap "Candy"
    Then "Candy" shows "Slipped"
    And the "Tap" trace reaches the database through "LogHabit"

  Scenario: An avoided habit counts its clean days from the day it was added
    Then "Candy" shows "1 day clean"

  Scenario: Saying when tracking started counts the clean days since then
    When I say "Candy" has been tracked since 8 days ago
    Then "Candy" shows "9 days clean"
    And the "SaveHabit" trace reaches the database through "UpdateHabit"

  Scenario: A slip today ends the clean days
    When I say "Candy" has been tracked since 8 days ago
    And I tap "Candy"
    Then "Candy" shows "Slipped"
    And "Candy" does not show "days clean"
