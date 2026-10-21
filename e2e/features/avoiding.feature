Feature: Avoiding a habit
  An avoided habit shows as avoided until you hold it to record a slip, and holding it again takes the slip back.
  A tap does nothing, so a slip is never recorded by accident.
  It keeps a streak of avoided days counted from when it was tracked.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I avoid "Candy" in "Health"

  Scenario: An avoided habit starts as avoided
    Then "Candy" shows "Avoided"

  Scenario: A tap does not record a slip
    When I tap "Candy"
    Then "Candy" shows "Avoided"

  Scenario: Holding records a slip
    When I hold "Candy"
    Then "Candy" shows "Slipped"
    And the "Tap" trace reaches the database through "SyncEntries"

  Scenario: Starting a scroll on an avoided habit does not record a slip
    When I start a scroll on "Candy" and keep my finger down
    Then "Candy" shows "Avoided"
    And I reload Today
    And "Candy" shows "Avoided"

  Scenario: Holding again takes the slip back
    When I hold "Candy"
    And I hold "Candy"
    Then "Candy" shows "Avoided"
    And the "Tap" trace reaches the database through "SyncEntries"

  Scenario: An avoided habit counts its avoided days from the day it was added
    Then "Candy" shows "1 day avoided"

  Scenario: Saying when tracking started counts the avoided days since then
    When I say "Candy" has been tracked since 8 days ago
    Then "Candy" shows "9 days avoided"
    And the "SaveHabit" trace reaches the database through "UpdateHabit"

  Scenario: A slip today ends the avoided days
    When I say "Candy" has been tracked since 8 days ago
    And I hold "Candy"
    Then "Candy" shows "Slipped"
    And "Candy" does not show "days avoided"
