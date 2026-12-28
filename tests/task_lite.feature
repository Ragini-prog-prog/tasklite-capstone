@tasklite
Feature: TaskLite - task management, deletion and status filtering
  As a TaskLite user
  I want to add, delete, update and filter tasks
  So that I can track my work

  Background:
    Given I open the TaskLite page with no saved data

  # ---------------------------------------------------------------
  # Baseline: adding tasks
  # ---------------------------------------------------------------
  @smoke @add
  Scenario: Add a task with the Add Task button
    When I type "Buy milk" into the task input
    And I click the "Add Task" button
    Then the task list contains "Buy milk" with status "Open"
    And the task input is empty

  @add
  Scenario: Add a task by pressing Enter
    When I type "Pay rent" into the task input
    And I press Enter
    Then the task list contains "Pay rent" with status "Open"

  @add @negative
  Scenario: Blank task names are rejected
    When I type "   " into the task input
    And I click the "Add Task" button
    Then the task list is empty
    And the empty message is "No tasks yet. Add one above!"

  @add @security
  Scenario: Task names are rendered as text, not HTML
    When I add the task "<b>bold</b><img src=x onerror=alert(1)>"
    Then the task list shows the literal text "<b>bold</b><img src=x onerror=alert(1)>"
    And no HTML elements are created inside the task name cell

  @add @persistence
  Scenario: Added tasks survive a page refresh
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I refresh the page
    Then the task list contains "Buy milk" with status "Open"

  # ---------------------------------------------------------------
  # EPIC TL-1: Task Deletion
  # ---------------------------------------------------------------

  # TL-2 AC1
  @deletion @TL-2
  Scenario: Each task row shows a Delete button in the Actions column
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
    Then the table has an "Actions" column
    And each task row shows a "Delete" button

  # TL-2 AC2 + TL-8 AC3
  @deletion @TL-2 @TL-8 @smoke
  Scenario: Deleting a task removes only that task
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
    When I click Delete on "Buy milk"
    And I confirm the deletion
    Then the task list does not contain "Buy milk"
    And the task list contains "Pay rent" with status "Open"

  # TL-2 AC3
  @deletion @TL-2 @persistence
  Scenario: Deletion persists after refresh
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
    When I click Delete on "Buy milk"
    And I confirm the deletion
    And I refresh the page
    Then the task list does not contain "Buy milk"
    And the task list contains "Pay rent" with status "Open"

  # TL-2 AC4
  @deletion @TL-2
  Scenario: Deleting one of two tasks with the same name removes only one
    Given the following tasks exist:
      | name      | status |
      | Call John | Open   |
      | Call John | Open   |
    When I click Delete on the first "Call John" task
    And I confirm the deletion
    Then exactly 1 task named "Call John" remains

  # TL-8 AC1
  @deletion @TL-8
  Scenario: A confirmation prompt names the task
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I click Delete on "Buy milk"
    Then a confirmation prompt reads 'Delete "Buy milk"?'
    And the prompt offers "Confirm" and "Cancel" buttons

  # TL-8 AC2
  @deletion @TL-8
  Scenario: Cancelling keeps the task
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I click Delete on "Buy milk"
    And I cancel the deletion
    Then the task list contains "Buy milk" with status "Open"
    And the stored data still contains 1 task

  # TL-8 (TL-10: Esc cancels)
  @deletion @TL-8 @keyboard
  Scenario: Pressing Escape cancels the confirmation
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I click Delete on "Buy milk"
    And I press Escape
    Then the task list contains "Buy milk" with status "Open"
    And the confirmation prompt is not shown

  # TL-12 AC1
  @deletion @TL-12
  Scenario: Deleting the last task shows the empty state
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I click Delete on "Buy milk"
    And I confirm the deletion
    Then the task list is empty
    And the empty message is "No tasks yet. Add one above!"

  # TL-12 AC2
  @deletion @TL-12
  Scenario: Adding a task after emptying the list hides the empty state
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    And I click Delete on "Buy milk"
    And I confirm the deletion
    When I add the task "Walk dog"
    Then the empty message is hidden
    And the task list contains "Walk dog" with status "Open"

  # ---------------------------------------------------------------
  # EPIC TL-20: Status Filtering
  # ---------------------------------------------------------------

  # TL-21 AC1
  @status @TL-21
  Scenario: A task's status can be chosen from three options
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    Then the status options for "Buy milk" are "Open, In Progress, Done"

  # TL-21 AC2
  @status @TL-21 @persistence
  Scenario: Changing a status persists after refresh
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I change the status of "Buy milk" to "Done"
    And I refresh the page
    Then the task list contains "Buy milk" with status "Done"

  # TL-21 AC3
  @status @TL-21
  Scenario: Each status has a distinct badge color
    Given the following tasks exist:
      | name   | status      |
      | Task A | Open        |
      | Task B | In Progress |
      | Task C | Done        |
    Then the three status badges have different colors

  # TL-21 AC4
  @status @TL-21
  Scenario: New tasks default to Open
    When I add the task "Walk dog"
    Then the task list contains "Walk dog" with status "Open"

  # TL-21 TL-24a
  @status @TL-21 @migration
  Scenario: Stored tasks with a missing or unknown status are repaired to Open
    Given the stored tasks contain "Legacy A" with no status and "Legacy B" with status "Archived"
    When I refresh the page
    Then the task list contains "Legacy A" with status "Open"
    And the task list contains "Legacy B" with status "Open"

  # TL-25 AC1
  @filter @TL-25
  Scenario: Filter options are All, Open, In Progress, Done and default to All
    Then the filter options are "All, Open, In Progress, Done"
    And the selected filter is "All"

  # TL-25 AC2
  @filter @TL-25 @smoke
  Scenario: Selecting a filter shows only matching tasks
    Given the following tasks exist:
      | name     | status      |
      | Buy milk | Open        |
      | Pay rent | In Progress |
      | Walk dog | Done        |
    When I select the "Done" filter
    Then the visible tasks are "Walk dog"

  # TL-25 AC3
  @filter @TL-25
  Scenario: Selecting All resets the filter
    Given the following tasks exist:
      | name     | status      |
      | Buy milk | Open        |
      | Pay rent | In Progress |
      | Walk dog | Done        |
    And I select the "Done" filter
    When I select the "All" filter
    Then the visible tasks are "Buy milk, Pay rent, Walk dog"

  # TL-25 AC4
  @filter @TL-25
  Scenario: Filtering is view-only and does not change stored data
    Given the following tasks exist:
      | name     | status      |
      | Buy milk | Open        |
      | Pay rent | In Progress |
      | Walk dog | Done        |
    When I select the "Done" filter
    Then the stored data still contains 3 tasks

  # TL-25 AC5
  @filter @TL-25
  Scenario: A new task added under a non-matching filter is saved but hidden
    Given the following tasks exist:
      | name     | status |
      | Walk dog | Done   |
    And I select the "Done" filter
    When I add the task "Buy milk"
    Then the visible tasks are "Walk dog"
    And the stored data still contains 2 tasks
    When I select the "Open" filter
    Then the visible tasks are "Buy milk"

  # TL-25 AC6
  @filter @TL-25
  Scenario: Changing a status under an active filter removes the task from the view
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
    And I select the "Open" filter
    When I change the status of "Buy milk" to "Done"
    Then the visible tasks are "Pay rent"

  # TL-25 AC7
  @filter @deletion @TL-25
  Scenario: Deleting under an active filter keeps the filter applied
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
      | Walk dog | Done   |
    And I select the "Open" filter
    When I click Delete on "Buy milk"
    And I confirm the deletion
    Then the visible tasks are "Pay rent"
    And the selected filter is "Open"
    And the stored data still contains 2 tasks

  # TL-31 AC1
  @filter @TL-31
  Scenario: A filter with no matches shows a filter-specific message
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
    When I select the "In Progress" filter
    Then the task list is empty
    And the empty message is "No tasks match this filter."

  # TL-31 AC2
  @filter @TL-31
  Scenario Outline: With no tasks at all every filter shows the generic empty message
    When I select the "<filter>" filter
    Then the empty message is "No tasks yet. Add one above!"

    Examples:
      | filter      |
      | All         |
      | Open        |
      | In Progress |
      | Done        |

  # TL-35 AC1
  @filter @TL-35 @persistence
  Scenario: The selected filter is remembered after refresh
    Given the following tasks exist:
      | name     | status |
      | Buy milk | Open   |
      | Walk dog | Done   |
    And I select the "Done" filter
    When I refresh the page
    Then the selected filter is "Done"
    And the visible tasks are "Walk dog"

  # TL-35 AC2
  @filter @TL-35 @negative
  Scenario: An invalid stored filter falls back to All
    Given the stored filter is "Bogus"
    When I refresh the page
    Then the selected filter is "All"

  @filter @TL-35 @negative
  Scenario: The app still works when localStorage is blocked
    Given localStorage is blocked
    When I open the TaskLite page
    And I add the task "Buy milk"
    Then the task list contains "Buy milk" with status "Open"
    And the selected filter is "All"

  # ---------------------------------------------------------------
  # EPIC TL-40: Persistence warnings and multi-tab synchronization
  # ---------------------------------------------------------------

  @persistence @negative @banner
  Scenario: A persistence warning banner appears when localStorage write fails and the app remains usable
    Given localStorage writes fail
    When I add the task "Buy milk"
    Then a persistence warning banner is shown
    And the task list contains "Buy milk" with status "Open"
    When I add the task "Pay rent"
    Then the task list contains "Pay rent" with status "Open"
    And the persistence warning banner is still shown

  @persistence @negative @banner
  Scenario: The persistence warning banner clears when persistence recovers on a subsequent save
    Given localStorage writes fail
    When I add the task "Buy milk"
    Then a persistence warning banner is shown
    Given localStorage writes succeed
    When I add the task "Pay rent"
    Then the persistence warning banner is hidden
    And the stored data contains "Pay rent" with status "Open"

  @persistence @multitab
  Scenario: Tasks sync across tabs via the storage event
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
    When tab 1 adds the task "Pay rent"
    Then tab 2 shows the task list contains "Pay rent" with status "Open"
    And tab 2 shows the task list contains "Buy milk" with status "Open"

  @filter @persistence @multitab
  Scenario: The selected filter syncs across tabs via the storage event
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
      | Walk dog | Done   |
    When tab 1 selects the "Done" filter
    Then tab 2 shows the selected filter is "Done"
    And tab 2 shows the visible tasks are "Walk dog"

  @deletion @multitab @keyboard
  Scenario: Confirm-delete UI resets if the task is deleted in another tab while the prompt is open
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
    And tab 2 is showing the task list contains "Buy milk" with status "Open"
    When tab 2 clicks Delete on "Buy milk"
    Then tab 2 shows a confirmation prompt reads 'Delete "Buy milk"?'
    When tab 1 deletes the task "Buy milk"
    Then tab 2 shows the confirmation prompt is not shown
    And tab 2 shows the task list does not contain "Buy milk"
    And tab 2 shows the empty message is "No tasks yet. Add one above!"

  # ---------------------------------------------------------------
  # EPIC EPMCDMETST-83634: Persistence warning + multi-tab sync
  # ---------------------------------------------------------------

  @epmcdmetst-83634 @persistence-warning @persistence @negative @banner
  Scenario: A persistence warning banner appears when localStorage write fails after adding a task
    Given localStorage writes fail
    When I add the task "Buy milk"
    Then a persistence warning banner is shown
    And the task list contains "Buy milk" with status "Open"

  @epmcdmetst-83634 @persistence-warning @persistence @negative @banner
  Scenario: The persistence warning banner clears after persistence recovers and a subsequent successful save
    Given localStorage writes fail
    When I add the task "Buy milk"
    Then a persistence warning banner is shown
    Given localStorage writes succeed
    When I add the task "Pay rent"
    Then the persistence warning banner is hidden
    And the stored data contains "Pay rent" with status "Open"

  @epmcdmetst-83634 @multitab-sync @persistence @multitab
  Scenario: Multi-tab: adding a task in Tab A updates Tab B (storage event sync)
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
    When tab 1 adds the task "Pay rent"
    Then tab 2 shows the task list contains "Pay rent" with status "Open"
    And tab 2 shows the task list contains "Buy milk" with status "Open"

  @epmcdmetst-83634 @multitab-sync @filter @persistence @multitab
  Scenario: Multi-tab: changing filter in Tab A updates Tab B
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
      | Walk dog | Done   |
    When tab 1 selects the "Done" filter
    Then tab 2 shows the selected filter is "Done"
    And tab 2 shows the visible tasks are "Walk dog"

  @epmcdmetst-83634 @multitab-sync @deletion @persistence @multitab
  Scenario: Multi-tab: deleting a task in Tab A updates Tab B
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
      | Pay rent | Open   |
    And tab 2 is showing the task list contains "Buy milk" with status "Open"
    And tab 2 is showing the task list contains "Pay rent" with status "Open"
    When tab 1 deletes the task "Buy milk"
    Then tab 2 shows the task list does not contain "Buy milk"
    And tab 2 shows the task list contains "Pay rent" with status "Open"

  @epmcdmetst-83634 @multitab-sync @deletion @multitab @keyboard
  Scenario: Multi-tab: if Tab B is showing delete confirmation, and Tab A deletes that task, Tab B closes the confirm UI
    Given I have TaskLite open in two tabs
    And the following tasks exist in tab 1:
      | name     | status |
      | Buy milk | Open   |
    And tab 2 is showing the task list contains "Buy milk" with status "Open"
    When tab 2 clicks Delete on "Buy milk"
    Then tab 2 shows a confirmation prompt reads 'Delete "Buy milk"?'
    When tab 1 deletes the task "Buy milk"
    Then tab 2 shows the confirmation prompt is not shown
    And tab 2 shows the task list does not contain "Buy milk"
    And tab 2 shows the empty message is "No tasks yet. Add one above!"
