Feature: Habits done a few times a week
  A habit done fewer than 7 times a week is asked for on days picked at random, and only shows on Today on those days.
  It can still be logged from its page on any day.

  Background:
    Given I have the habit "Peloton" in "Health"
    And I do "Peloton" 1 time a week

  Scenario: Logging it from its page counts it today
    When I open "Peloton"
    And I log it today
    And I go to "Today"
    Then "Peloton" is done
    And the "Tap" trace commits on the phone through "Tracking.recordDone"
    And the server stores the phone's "v1.EntryRecorded"

  Scenario: Make-ups can be turned off
    When I open "Peloton"
    And I turn off its make-ups
    And I save the habit
    And I reload and open "Peloton"
    Then its make-ups are off
