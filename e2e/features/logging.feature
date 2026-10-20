Feature: Logging a habit
  Tapping a habit on Today logs it for today, and holding it takes the last tap back.

  Background:
    Given I have the habit "Vitamins" in "Health"

  Scenario: A tap logs the habit and is traced from the browser to the database
    When I tap "Vitamins"
    Then "Vitamins" is done
    And the "Tap" trace commits on the phone through "Tracking.recordDone"
    And the server stores the phone's "v1.EntryRecorded"

  Scenario: The log survives a reload
    When I tap "Vitamins"
    And I reload Today
    Then "Vitamins" is done

  Scenario: Holding takes the tap back
    When I tap "Vitamins"
    And I hold "Vitamins"
    Then "Vitamins" is not done
    And the "Tap" trace commits on the phone through "Tracking.undoLast"
    And the server stores the phone's "v1.EntryRecorded"
