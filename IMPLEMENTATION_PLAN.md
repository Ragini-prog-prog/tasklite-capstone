TaskLite Enhancements — 1‑Page Implementation Plan (index.html)
Scope
Implement the JIRA backlog features in index.html only (HTML + Tailwind + Vanilla JS + localStorage):


Task Deletion: per-task delete action with confirmation, persistent removal.

Status Updates: allow changing status (Open, In Progress, Done) per task.

Status Filtering: filter visible tasks by status (and optional persistence of filter).

Empty-state correctness: differentiate between “no tasks at all” vs “no tasks match filter”.

Minor a11y: label/ARIA for input + empty-state announcements.

Design Decisions
Data model (localStorage: tasklite.tasks)
Store tasks as: { id: string, name: string, status: string }

ID generation: crypto.randomUUID() with fallback (Date.now() + random suffix).

Statuses: constant STATUSES = ["Open","In Progress","Done"], default "Open".

Filtering: keep full tasks array; render uses currentFilter to compute visibleTasks (no mutation).

Delete confirmation UI: inline confirmation state via pendingDeleteId (no modal lib).

Event handling: event delegation on <tbody> for delete/status actions.

Optional: persist filter to localStorage key tasklite.filter.

Step-by-Step Implementation
1) Update HTML structure
Add an accessible label for the task input (<label class="sr-only" for="task-input">New task</label> or aria-label).

Add Filter control above table:

<select id="status-filter"> with options: All, Open, In Progress, Done.

Add an Actions column to the table header.

Add aria-live="polite" to the empty-state element (#empty-message) so screen readers get updates.

2) Add/adjust JS constants + helpers
Add:

const STATUSES = [...], const DEFAULT_STATUS = "Open"

function generateId() { ... }

Add load normalization (migration) in loadTasks():

Ensure each task has id (generate if missing)

Ensure valid status (default to Open)

Drop/ignore invalid entries (non-string name, etc.)

3) Implement status editing (prereq for filtering)
In renderTasks(...), replace static status text/badge with a per-row <select>:

Set select.value = task.status

Add data-action="status" and data-id="...".

Add updateStatus(id, newStatus):

validate in STATUSES, update task, saveTasks(), re-render.

4) Implement deletion + confirmation
Add per-row Delete button in Actions cell:

data-action="delete" + data-id.

Add pendingDeleteId = null.

On delete click:

set pendingDeleteId = id, re-render row to show Confirm / Cancel buttons.

On confirm:

remove by id, saveTasks(), clear pendingDeleteId, re-render.

On cancel:

clear pendingDeleteId, re-render.

5) Implement filtering (render-only)
Add let currentFilter = "All";

Add getVisibleTasks(tasks) returning:

all tasks if All, else tasks.filter(t => t.status === currentFilter)

Wire #status-filter change:

update currentFilter, re-render.

Update renderTasks empty-state logic:

if tasks.length === 0 → “No tasks yet…”

else if visibleTasks.length === 0 → “No tasks match this filter.”

else hide empty-state.

6) (Optional) Persist filter
Save currentFilter to localStorage('tasklite.filter') on change; load on init and set <select> value.

Testing (manual checklist)
Add task: persists after refresh; defaults to Open; uses unique id.

Change status: status persists after refresh; changing status under active filter may hide/show task correctly.

Filter:

“All” shows all tasks

Status filters show only matching tasks

Empty-state shows filter-specific message when no matches

Delete:

Delete shows confirm UI; Cancel keeps task

Confirm removes task and persists after refresh

Deleting last visible task under a filter shows “No tasks match this filter.”

Deleting last overall task shows “No tasks yet…”

A11y sanity: input has label/aria-label; empty-state updates are announced (aria-live).