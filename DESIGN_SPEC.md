# TaskLite Design Specification: Task Deletion and Status Filtering

**Target:** `index.html` (single file, Tailwind CDN, vanilla JS, `localStorage`)
**Sources:** `JIRA_BACKLOG.md`, `IMPLEMENTATION_PLAN.md`, current `index.html`

---

## 1. Overview and Scope

### In scope
- **Task Deletion**: per-row Delete action, inline Confirm/Cancel step, persisted removal (TL-2, TL-8, TL-12).
- **Status Filtering**: filter control (All, Open, In Progress, Done), view-only filtering, filter-aware empty state, optional filter persistence (TL-25, TL-31, TL-35).
- **Prerequisite**: per-task status change (TL-21). Filtering has no value while every task is "Open".
- **Accessibility** for the above: labels, `aria-live`, keyboard support.

### Out of scope
- Backend, frameworks, multi-file refactor.
- Duplicate-name prevention and input length limits (backlog gap 8).

### Current state (from `index.html`)

| Area | Today | Change |
|------|-------|--------|
| Table columns | Task, Status | Add **Actions** |
| Status | Static green badge, hardcoded `'Open'` | Per-row `<select>` and per-status color |
| ID | `Date.now()` | `crypto.randomUUID()` with fallback |
| Render | `renderTasks(tasks)` renders everything | Renders `getVisibleTasks()` |
| Empty message | One static string | Two conditional strings plus `aria-live` |

---

## 2. Data Model and Persistence

### Task object
```js
{ id: string, name: string, status: "Open" | "In Progress" | "Done" }
```

### Constants
```js
const STATUSES       = ['Open', 'In Progress', 'Done'];
const DEFAULT_STATUS = 'Open';
const FILTERS        = ['All', ...STATUSES];
const STATUS_STYLES  = {          // distinct badge/select colors (TL-21 AC3)
  'Open':        'bg-emerald-100 text-emerald-700',
  'In Progress': 'bg-amber-100 text-amber-700',
  'Done':        'bg-slate-200 text-slate-600',
};
```

### `localStorage` keys

| Key | Value | Notes |
|-----|-------|-------|
| `tasklite.tasks` | JSON array of tasks | Always the **full** list, never the filtered view |
| `tasklite.filter` | `"All"` or a value in `STATUSES` | Optional (TL-35). Invalid value falls back to `"All"` |

Both keys use the existing `try/catch` pattern, so the app works in memory if storage is blocked.

### Runtime state

| Variable | Initial | Purpose |
|----------|---------|---------|
| `tasks` | `loadTasks()` | Source of truth, full list |
| `currentFilter` | `loadFilter()` or `"All"` | View-only filter |
| `pendingDeleteId` | `null` | Id of the row showing Confirm/Cancel. At most one |

### Load normalization (`loadTasks`)
- Drop entries that are not objects or have a non-string `name`.
- Missing or non-string `id`: generate one with `generateId()`. Legacy numeric ids are coerced to strings.
- Missing or unknown `status`: set to `"Open"`.

---

## 3. UI Wireframes

### 3.1 Default view (filter = All)
```
+------------------------------------------------------------------+
|  TaskLite                                                        |
|                                                                  |
|  [ What needs to be done?                      ]  [ Add Task ]   |
|                                                                  |
|  Filter: [ All          v ]                                      |
|                                                                  |
|  +------------------------------------------------------------+  |
|  | TASK                        | STATUS          | ACTIONS      |  |
|  |-----------------------------+-----------------+--------------|  |
|  | Buy milk                    | [ Open        v]| [ Delete ]   |  |
|  | Pay rent                    | [ In Progress v]| [ Delete ]   |  |
|  | File taxes                  | [ Done        v]| [ Delete ]   |  |
|  +------------------------------------------------------------+  |
+------------------------------------------------------------------+
```

### 3.2 Filtered view (filter = Done)
```
  Filter: [ Done         v ]

  +------------------------------------------------------------+
  | TASK                        | STATUS          | ACTIONS      |
  |-----------------------------+-----------------+--------------|
  | File taxes                  | [ Done        v]| [ Delete ]   |
  +------------------------------------------------------------+
  (Buy milk and Pay rent are not rendered but remain in storage.)
```

### 3.3 Inline delete confirmation (row in confirm mode)
```
  | Pay rent                    | [ In Progress v]| Delete "Pay rent"?       |
  |                             |                 | [Confirm]  [Cancel]      |
```
- Only the row with `pendingDeleteId === task.id` is in confirm mode.
- The prompt names the task (TL-8 AC1).
- Focus moves to **Cancel** (the safe default) when the row enters confirm mode.

### 3.4 Empty states

**A. No tasks stored at all**
```
  +------------------------------------------------------------+
  | TASK                        | STATUS          | ACTIONS      |
  +------------------------------------------------------------+
  |              No tasks yet. Add one above!                  |
  +------------------------------------------------------------+
```

**B. Tasks exist, none match the filter** (filter = In Progress, no matches)
```
  Filter: [ In Progress  v ]
  +------------------------------------------------------------+
  | TASK                        | STATUS          | ACTIONS      |
  +------------------------------------------------------------+
  |              No tasks match this filter.                   |
  +------------------------------------------------------------+
```

### 3.5 Narrow screens (< 640px)
The table is kept, with `td, th { word-break: break-word }` as today. Controls stack and the Actions column stays reachable.
```
  +--------------------------------------+
  | TaskLite                             |
  | [ What needs to be done?           ] |
  | [ Add Task                         ] |
  | Filter: [ All                    v ] |
  | +----------------------------------+ |
  | | Buy milk, long names wrap onto   | |
  | | the next line                    | |
  | | [ Open v ]            [ Delete ] | |
  | +----------------------------------+ |
  +--------------------------------------+
```
Buttons keep at least a 40x40px hit area.

---

## 4. Component and DOM Specification

### 4.1 Task input label (a11y)
```html
<label for="task-input" class="sr-only">New task</label>
```

### 4.2 Filter bar (new, above the table)
```html
<div class="mb-3 flex items-center gap-3">
  <label for="status-filter" class="text-sm text-slate-600">Filter</label>
  <select id="status-filter"
          class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm
                 focus:outline-none focus:ring-2 focus:ring-indigo-500">
    <option value="All">All</option>
    <option value="Open">Open</option>
    <option value="In Progress">In Progress</option>
    <option value="Done">Done</option>
  </select>
</div>
```

### 4.3 Table header
```html
<th class="px-4 py-3">Task</th>
<th class="px-4 py-3 w-40">Status</th>
<th class="px-4 py-3 w-48">Actions</th>   <!-- new -->
```

### 4.4 Row, normal mode
| Cell | Content | Attributes |
|------|---------|------------|
| Task | `textContent = task.name` | Never `innerHTML` |
| Status | `<select>` with `STATUSES` options, `value = task.status` | `data-action="status"`, `data-id`, `aria-label="Status for task: {name}"`, classes from `STATUS_STYLES` |
| Actions | `<button type="button">Delete</button>` | `data-action="delete"`, `data-id`, `aria-label="Delete task: {name}"` |

### 4.5 Row, confirm mode (`pendingDeleteId === task.id`)
The Actions cell is replaced by:

| Element | Attributes |
|---------|------------|
| Prompt text `Delete "{name}"?` | Set with `textContent` |
| Confirm button (red) | `data-action="confirm-delete"`, `data-id` |
| Cancel button (neutral) | `data-action="cancel-delete"`, `data-id`, receives focus |

### 4.6 Empty-state region
```html
<p id="empty-message" aria-live="polite"
   class="hidden p-6 text-center text-slate-400"></p>
```
The text is set in `render()`. It is not hardcoded.

### 4.7 Event wiring
- **One** delegated `click` listener on `#task-body` that switches on `event.target.closest('[data-action]')`.
- **One** delegated `change` listener on `#task-body` for `data-action="status"`.
- `change` listener on `#status-filter`.
- `keydown` listener on `document`: `Escape` with `pendingDeleteId !== null` cancels the pending delete.

---

## 5. Data Flow

### Invariants
1. `tasks` is the single source of truth. Add, delete and status update always operate on the **full** array.
2. Filtering exists only in `render()`, through `getVisibleTasks()`. It never mutates `tasks` or storage.
3. Every state change ends with `saveTasks()` (where data changed) and then `render()`.

```js
function getVisibleTasks() {
  return currentFilter === 'All'
    ? tasks
    : tasks.filter(t => t.status === currentFilter);
}
```

### 5.1 Page load
```
DOMContentLoaded / script end
        |
        v
loadTasks()  --normalize--> tasks[]
loadFilter() --validate---> currentFilter   ("All" if missing/invalid/blocked)
pendingDeleteId = null
status-filter.value = currentFilter
        |
        v
render()
```

### 5.2 Render
```
render()
  |
  +-- visible = getVisibleTasks()
  +-- tbody.clear()
  +-- for each task in visible:
  |       build <tr>  (confirm mode if task.id === pendingDeleteId)
  |
  +-- if tasks.length === 0      -> empty-message = "No tasks yet. Add one above!"   (show)
      else if visible.length = 0 -> empty-message = "No tasks match this filter."    (show)
      else                       -> hide empty-message
```

### 5.3 Add task (interaction with filter)
```
Click Add / Enter
  |
  v
name = input.trim()  --empty--> focus input, stop
  |
  v
tasks.push({ id: generateId(), name, status: 'Open' })
saveTasks(tasks)
render()           // new task is hidden if currentFilter is neither All nor Open
clear input, focus input
```

### 5.4 Change status (TL-21, interaction with filter)
```
change on status <select>  (data-id, new value)
  |
  v
updateStatus(id, value)
  |-- value not in STATUSES --> ignore
  |-- task.status = value
  |-- saveTasks(tasks)
  v
render()           // row disappears if it no longer matches currentFilter
```

### 5.5 Delete with inline confirmation
```
 (1) Click Delete
       |
       v
     pendingDeleteId = id
     render()                      -> row shows [Confirm] [Cancel]
       |
       +----------------+----------------------------+
       |                |                            |
 (2a) Confirm      (2b) Cancel / Esc          (2c) Click Delete on another row
       |                |                            |
       v                v                            v
 tasks = tasks.filter(  pendingDeleteId = null   pendingDeleteId = new id
   t => t.id !== id)    render()                  render()
 saveTasks(tasks)
 pendingDeleteId = null
 render()                  // currentFilter is unchanged
```

### 5.6 Filter change
```
change on #status-filter
  |
  v
currentFilter = value   (validate against FILTERS, else "All")
pendingDeleteId = null  // avoid a confirm row that is no longer in view
saveFilter(currentFilter)    // tasklite.filter, optional (TL-35)
render()
```

### 5.7 Overall component flow
```
        +------------------+
        |   User actions   |
        +--------+---------+
                 |
   +-------------+--------------+----------------+
   |             |              |                |
 Add          Status          Delete          Filter
   |             |              |                |
   v             v              v                v
 tasks[] <---- mutate ----> tasks[]        currentFilter
   |                            |                |
   +----------> saveTasks <-----+                +--> saveFilter
                    |                                    |
                    v                                    v
            localStorage                           localStorage
         tasklite.tasks                           tasklite.filter
                    \                                   /
                     +---------> render() <------------+
                                    |
                      getVisibleTasks() + empty-state rules
                                    |
                                    v
                                   DOM
```

---

## 6. Empty-State Rules

| Condition | Message | Table body |
|-----------|---------|------------|
| `tasks.length === 0` (any filter) | `No tasks yet. Add one above!` | empty |
| `tasks.length > 0` and `visible.length === 0` | `No tasks match this filter.` | empty |
| `visible.length > 0` | (hidden) | rows |

---

## 7. Accessibility

| Requirement | Implementation |
|-------------|----------------|
| Input has a label | `<label class="sr-only" for="task-input">` |
| Filter has a label | Visible `<label for="status-filter">` |
| Delete is identifiable | `aria-label="Delete task: {name}"` on a real `<button>` |
| Status select is identifiable | `aria-label="Status for task: {name}"` |
| Results changes announced | `aria-live="polite"` on `#empty-message` |
| Keyboard | Everything reachable by Tab. **Esc** cancels the confirm. **Enter/Space** activate buttons |
| Focus management | On entering confirm mode, focus **Cancel**. After confirm or cancel, restore focus to the Delete button of the same row, or to the filter or input if the row is gone |
| Focus visibility | Keep Tailwind `focus:ring-2 focus:ring-indigo-500` on all controls |
| Color not the only signal | Status text is always shown in the badge or select |

---

## 8. Edge Cases

| # | Case | Expected behavior |
|---|------|-------------------|
| 1 | Two tasks with the same name | Delete targets `id`, so only the chosen row is removed (TL-2 AC4) |
| 2 | Delete while a filter is active | Only that task is removed. The filter stays applied (TL-25 AC7) |
| 3 | Delete the last visible task under a filter | Other tasks remain, so show "No tasks match this filter." |
| 4 | Delete the very last task | Show "No tasks yet. Add one above!" (TL-12 AC1) |
| 5 | Add a task after emptying the list | The empty message disappears and the task is shown (TL-12 AC2) |
| 6 | Add under filter "Done" | Task is saved but not shown until the filter includes Open (TL-25 AC5) |
| 7 | Status changed under an active filter | Row disappears if no longer matching (TL-25 AC6) |
| 8 | Filter changed while a confirm is open | `pendingDeleteId` is cleared |
| 9 | Esc pressed with no pending delete | No-op |
| 10 | `localStorage` blocked | App works in memory. Filter defaults to "All" without errors (TL-35 AC2) |
| 11 | Corrupt or legacy stored data | Normalize on load: missing id or status is repaired, invalid entries dropped |
| 12 | Stored filter not in `FILTERS` | Default to "All" |
| 13 | Task name containing HTML | Rendered as text via `textContent`, including in the confirm prompt |
| 14 | Rapid adds | `generateId()` avoids collisions that `Date.now()` could cause |

---

## 9. Traceability

| Story | Points | Covered in |
|-------|:------:|------------|
| TL-2 Delete a single task | 3 | 3.1, 4.3, 4.4, 5.5, edge cases 1-2 |
| TL-8 Confirm before deleting | 2 | 3.3, 4.5, 5.5, 7 |
| TL-12 Empty state after deletion | 1 | 3.4, 5.2, 6, edge cases 4-5 |
| TL-21 Change a task's status (prerequisite) | 3 | 2, 3.1, 4.4, 5.4 |
| TL-25 Filter tasks by status | 3 | 3.2, 4.2, 5.2, 5.6, edge cases 2, 6, 7 |
| TL-31 Filtered empty state | 1 | 3.4, 4.6, 6 |
| TL-35 Remember the selected filter (optional) | 1 | 2, 5.1, 5.6, edge cases 10, 12 |

### Definition of Done (from backlog)
- All user-facing text is rendered with `textContent`. No `innerHTML` with user data.
- All controls are keyboard accessible.
- The `localStorage`-blocked fallback still works.
- Automated tests pass for each story's acceptance criteria.

---

## 10. Implementation Order

1. `generateId()` and load normalization (TL-6, TL-24a)
2. Actions column and Delete with event delegation (TL-2)
3. Empty-state handling (TL-12)
4. Inline confirm (TL-8)
5. Status `<select>` and `updateStatus` (TL-21)
6. Filter control, `getVisibleTasks`, conditional empty message (TL-25, TL-31)
7. Filter persistence (TL-35, optional)
