Feature: Logging offline
  A tap with no connection counts straight away, is kept on the phone, and is sent once the connection is back.
  The app also opens with no connection, showing what it had.

  Background:
    Given I have the habit "Vitamins" in "Health"

  Scenario: A tap with no connection counts now and reaches the server later
    When I lose my connection
    And I tap "Vitamins"
    Then "Vitamins" is done
    And I see "You're offline"
    When my connection comes back
    Then the "LoadAll" trace reaches the database through "SyncEntries"
    And I no longer see "You're offline"
    When I reload Today
    Then "Vitamins" is done

  Scenario: The app opens with no connection
    Given the app is ready to work offline
    When I lose my connection
    And I reload Today
    Then "Vitamins" is not done
    And I see "You're offline"
