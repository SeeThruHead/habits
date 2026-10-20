Feature: Avoiding a habit
  An avoided habit is clean until you hold it to record a slip, and holding it again takes the slip back.
  A tap does nothing, so a slip is never recorded by accident.
  It keeps a streak of clean days counted from when it was tracked.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I avoid "Candy" in "Health"

  Scenario: An avoided habit starts clean
    Then "Candy" shows "Clean"

  Scenario: A tap does not record a slip
    When I tap "Candy"
    Then "Candy" shows "Clean"

  Scenario: Holding records a slip
    When I hold "Candy"
    Then "Candy" shows "Slipped"
    And the "Tap" trace commits on the phone through "Tracking.recordDone"
    And the server stores the phone's "v1.EntryRecorded"

  Scenario: Starting a scroll on an avoided habit does not record a slip
    When I start a scroll on "Candy" and keep my finger down
    Then "Candy" shows "Clean"
    And I reload Today
    And "Candy" shows "Clean"

  Scenario: Holding again takes the slip back
    When I hold "Candy"
    And I hold "Candy"
    Then "Candy" shows "Clean"
    And the "Tap" trace commits on the phone through "Tracking.undoLast"
    And the server stores the phone's "v1.EntryRecorded"

  Scenario: An avoided habit counts its clean days from the day it was added
    Then "Candy" shows "1 day clean"

  Scenario: Saying when tracking started counts the clean days since then
    When I say "Candy" has been tracked since 8 days ago
    Then "Candy" shows "9 days clean"
    And the "SaveHabit" trace commits on the phone through "Catalogue.updateHabit"
    And the server stores the phone's "v1.HabitUpdated"

  Scenario: A slip today ends the clean days
    When I say "Candy" has been tracked since 8 days ago
    And I hold "Candy"
    Then "Candy" shows "Slipped"
    And "Candy" does not show "days clean"
