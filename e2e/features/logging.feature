Feature: Logging a habit
  Tapping a habit on Today logs it for today, and holding it takes the last tap back.

  Background:
    Given I have the habit "Vitamins" in "Health"

  Scenario: A tap logs the habit and is traced from the browser to the database
    When I tap "Vitamins"
    Then "Vitamins" is done
    And the "Tap" trace reaches the database through "SyncEntries"

  Scenario: The log survives a reload
    When I tap "Vitamins"
    And I reload Today
    Then "Vitamins" is done

  Scenario: Holding takes the tap back
    When I tap "Vitamins"
    And I hold "Vitamins"
    Then "Vitamins" is not done
    And the "Tap" trace reaches the database through "SyncEntries"
