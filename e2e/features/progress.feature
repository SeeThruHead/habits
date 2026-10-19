Feature: Progress
  The score reflects what was done.

  Scenario: Doing every habit today scores 100
    Given I have the habit "Vitamins" in "Health"
    When I tap "Vitamins"
    And I open my progress
    Then my score is "100"
