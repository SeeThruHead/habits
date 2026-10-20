Feature: Editing a habit
  Changing a habit's settings in the editor saves only what you changed.

  Background:
    Given I have the habit "Vitamins" in "Health"

  Scenario: A changed setting is saved
    When I open "Vitamins"
    And I raise its weight
    And I save the habit
    And I reload and open "Vitamins"
    Then its weight reads "Counts 2×"
    And the "SaveHabit" trace commits on the phone through "Catalogue.updateHabit"
    And the server stores the phone's "v1.HabitUpdated"

  Scenario: Saving one setting keeps a change made elsewhere in the meantime
    When I open "Vitamins"
    And meanwhile another device raises the weight of "Vitamins"
    And I turn on its streak
    And I save the habit
    And I reload and open "Vitamins"
    Then its weight reads "Counts 2×"
