Feature: Notifications
  Settings says whether this device gets notifications and offers to turn them on.
  Checking asks the server for the key a browser subscribes with.

  Scenario: Settings says whether this device gets notifications
    Given I sign up
    When I go to "Settings"
    Then I see "This device"
    And I no longer see "Checking this device…"
    And the "CheckPush" trace reaches the database through "GetPushKey"
