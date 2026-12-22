# TaskLite `index.html` Analysis and JIRA Backlog

## 1. Analysis of the current code

**What exists:** adding a task (button or Enter), persistence in `localStorage` (`tasklite.tasks`), a two-column table (Task, Status), an empty-state message, and XSS-safe rendering via `textContent`.

**Missing features and gaps**

| # | Gap | Evidence | Impact |
|---|-----|----------|--------|
| 1 | **No task deletion** | The table has only Task and Status columns (lines 40-41), and no code removes from `tasks`. | Mistakes and finished tasks stay forever. |
| 2 | **No status filtering** | `renderTasks(tasks)` always renders the full array (line 127). | Users can't narrow the list. |
| 3 | **No way to change status** | `status: 'Open'` is hardcoded (line 112), and no code updates it. | Every task is "Open", so a filter would have nothing to separate. |
| 4 | **Filter-aware empty state is missing** | The message is "No tasks yet. Add one above!" (line 46). | It would be wrong when a filter matches nothing. |
| 5 | **Single badge color** | Always `emerald` (line 95). | Statuses can't be told apart visually. |
| 6 | **Weak ID generation** | `Date.now()` (line 112). | Collisions are possible on rapid adds, and deletion by id relies on uniqueness. |
| 7 | **Accessibility gaps** | The input has no `<label>` or `aria-label`, and there is no `aria-live` region. | Screen-reader users get no feedback on delete or filter changes. |
| 8 | **No input constraints or duplicate handling** | No `maxlength`, and duplicate names are allowed. | Minor, and out of scope here. |

**Dependency:** Status Filtering only has value once more than one status exists. Gap 3 is therefore a prerequisite, and I've included it as a story inside the Filtering epic. Please confirm that scope.

**Assumed status set:** `Open`, `In Progress`, `Done`. Adjust if your definition differs.

---

## 2. EPIC 1: Task Deletion
**Key:** TL-1
**Summary:** Allow users to permanently remove tasks from TaskLite
**Description:** Users can't remove tasks once they're added. This epic adds a per-task delete action with a confirmation step, persistence of the change, and correct empty-state handling.
**Labels:** `tasklite`, `frontend`, `crud`
**Priority:** High

### Story TL-2: Delete a single task
**As a** TaskLite user, **I want to** delete a task from my list, **so that** I can remove mistaken or obsolete items.
**Story points:** 3

**Acceptance Criteria**
- **AC1: Delete control visible**
  - **Given** the task list contains at least one task
  - **When** the page renders
  - **Then** each row shows a "Delete" button in a new Actions column.
- **AC2: Delete removes only the chosen task**
  - **Given** the list contains tasks "Buy milk" and "Pay rent"
  - **When** I click Delete on "Buy milk"
  - **Then** "Buy milk" is removed and "Pay rent" remains unchanged.
- **AC3: Deletion persists**
  - **Given** I deleted a task
  - **When** I refresh the page
  - **Then** the deleted task does not reappear.
- **AC4: Duplicate names handled by ID**
  - **Given** two tasks share the name "Call John"
  - **When** I delete the first one
  - **Then** only that task is removed and the other remains.

**Tasks**
- TL-3: Add an "Actions" `<th>` and a per-row Delete button (`aria-label="Delete task: {name}"`) in `renderTasks`.
- TL-4: Implement `deleteTask(id)` that filters `tasks` by id, calls `saveTasks`, and re-renders.
- TL-5: Use event delegation on `#task-body` with `data-id` instead of per-button listeners.
- TL-6: Replace `Date.now()` with a collision-safe id (`crypto.randomUUID()` with a fallback).
- TL-7: Write automated tests for AC1-AC4 (Playwright or similar).

### Story TL-8: Confirm before deleting
**As a** user, **I want** a confirmation before a task is deleted, **so that** I don't lose data by accident.
**Story points:** 2

**Acceptance Criteria**
- **AC1: Confirmation shown**
  - **Given** I click Delete on a task
  - **When** the action is triggered
  - **Then** a confirmation prompt names the task and offers Confirm and Cancel.
- **AC2: Cancel keeps the task**
  - **Given** the confirmation is displayed
  - **When** I click Cancel
  - **Then** the task remains and nothing is saved or changed.
- **AC3: Confirm deletes**
  - **Given** the confirmation is displayed
  - **When** I click Confirm
  - **Then** the task is removed and the list is updated.

**Tasks**
- TL-9: Decide the UI pattern (native `confirm()` vs inline or modal). Recommendation: a Tailwind inline confirm, because it is testable and accessible.
- TL-10: Implement the confirmation flow with keyboard support (Esc cancels, focus is managed).
- TL-11: Add tests for AC1-AC3.

### Story TL-12: Empty state after deletion
**As a** user, **I want** to see the empty-state message after deleting my last task, **so that** the UI stays consistent.
**Story points:** 1

**Acceptance Criteria**
- **AC1**
  - **Given** exactly one task exists
  - **When** I delete it
  - **Then** the table body is empty and "No tasks yet. Add one above!" is shown.
- **AC2**
  - **Given** the list is empty after a deletion
  - **When** I add a new task
  - **Then** the empty message disappears and the task is shown.

**Tasks**
- TL-13: Verify that `renderTasks` toggles `#empty-message` after delete.
- TL-14: Add tests for AC1-AC2.

---

## 3. EPIC 2: Status Filtering
**Key:** TL-20
**Summary:** Let users view tasks by status
**Description:** The task list can't be narrowed. This epic introduces multiple statuses (prerequisite), a status filter control, and correct empty-state and persistence behavior.
**Labels:** `tasklite`, `frontend`, `filtering`
**Priority:** Medium
**Dependency:** TL-21 must complete before TL-25.

### Story TL-21: Change a task's status (prerequisite)
**As a** user, **I want to** change a task's status, **so that** I can track progress.
**Story points:** 3

**Acceptance Criteria**
- **AC1: Status selectable**
  - **Given** a task with status "Open"
  - **When** I view its row
  - **Then** I can choose from Open, In Progress, and Done.
- **AC2: Status updates and persists**
  - **Given** I change a task's status to "Done"
  - **When** the change is made and I refresh the page
  - **Then** the badge shows "Done" and the status is retained.
- **AC3: Distinct visuals**
  - **Given** tasks with different statuses
  - **When** the table renders
  - **Then** each status badge has a distinct color.
- **AC4: New tasks default to Open**
  - **Given** I add a new task
  - **When** it appears in the list
  - **Then** its status is "Open".

**Tasks**
- TL-22: Define a `STATUSES` constant (`['Open','In Progress','Done']`) and a color map.
- TL-23: Replace the static badge with a `<select>` (or clickable badge) per row.
- TL-24: Implement `updateStatus(id, status)` with save and re-render.
- TL-24a: Migrate or validate stored tasks that have unknown or missing statuses.

### Story TL-25: Filter tasks by status
**As a** user, **I want to** filter the list by status, **so that** I can focus on relevant tasks.
**Story points:** 3

**Acceptance Criteria**
- **AC1: Filter options**
  - **Given** I'm on the TaskLite page
  - **When** I look above the table
  - **Then** I see filter options: All, Open, In Progress, Done (default: All).
- **AC2: Filter applies**
  - **Given** tasks exist with statuses Open, In Progress, and Done
  - **When** I select "Done"
  - **Then** only tasks with status "Done" are displayed.
- **AC3: All resets**
  - **Given** a filter other than All is active
  - **When** I select "All"
  - **Then** every task is displayed.
- **AC4: Data is untouched**
  - **Given** a filter is active
  - **When** I look at stored data
  - **Then** `localStorage` still contains all tasks (filtering is view-only).
- **AC5: New task under an active filter**
  - **Given** the "Done" filter is active
  - **When** I add a new task (status "Open")
  - **Then** the task is saved but not shown until the filter includes Open or All.
- **AC6: Status change under an active filter**
  - **Given** the "Open" filter is active
  - **When** I change an Open task to "Done"
  - **Then** it disappears from the filtered view.
- **AC7: Delete under a filter**
  - **Given** a filter is active
  - **When** I delete a visible task
  - **Then** only that task is removed and the filter stays applied.

**Tasks**
- TL-26: Add a filter control (segmented buttons or `<select>`, with `aria-pressed` or a label) above the table.
- TL-27: Add a `currentFilter` state and a `getVisibleTasks()` helper.
- TL-28: Update `renderTasks` to render the filtered list while `addTask`, `deleteTask`, and `updateStatus` operate on the full `tasks`.
- TL-29: Show a visible count of tasks per filter (optional).
- TL-30: Write tests for AC1-AC7.

### Story TL-31: Filtered empty state
**As a** user, **I want** a clear message when no tasks match my filter, **so that** I don't think my data is lost.
**Story points:** 1

**Acceptance Criteria**
- **AC1**
  - **Given** tasks exist but none are "In Progress"
  - **When** I select the "In Progress" filter
  - **Then** the message "No tasks match this filter." is shown, not "No tasks yet."
- **AC2**
  - **Given** no tasks exist at all
  - **When** any filter is selected
  - **Then** "No tasks yet. Add one above!" is shown.

**Tasks**
- TL-32: Make the empty-message text conditional on `tasks.length` and the filtered length.
- TL-33: Add `aria-live="polite"` to the empty or results region.
- TL-34: Add tests for AC1-AC2.

### Story TL-35: Remember the selected filter (optional, low priority)
**As a** user, **I want** my filter kept after refresh, **so that** my view is consistent.
**Story points:** 1

**Acceptance Criteria**
- **AC1**
  - **Given** I selected "Done"
  - **When** I reload the page
  - **Then** "Done" is still selected and the list is filtered accordingly.
- **AC2**
  - **Given** localStorage is blocked or the stored filter is invalid
  - **When** the page loads
  - **Then** the filter defaults to "All" without errors.

**Tasks**
- TL-36: Persist the filter under key `tasklite.filter`, reusing the `try/catch` pattern of `loadTasks`/`saveTasks`.
- TL-37: Add tests for AC1-AC2.

---

## 4. Summary

| Epic | Stories | Points |
|------|---------|--------|
| TL-1 Task Deletion | TL-2, TL-8, TL-12 | 6 |
| TL-20 Status Filtering | TL-21, TL-25, TL-31, TL-35 | 8 |

**Suggested order:** TL-6 (safe IDs), then TL-2, TL-12, TL-8, then TL-21, TL-25, TL-31, and TL-35 last.

**Cross-cutting Definition of Done:** the user-facing text in `index.html` is rendered with `textContent` only, so no `innerHTML` with user data. Controls are keyboard accessible. The `localStorage`-blocked fallback still works. Automated tests pass.

These key numbers (TL-1, TL-2, and so on) are placeholders. JIRA will assign real ones on import. I can also export this as a JIRA-importable CSV, or write it to a `.md` file in the repo.