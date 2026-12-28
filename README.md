# TaskLite

TaskLite is a lightweight, single-page task tracker built with vanilla JavaScript, Tailwind CSS (via CDN) and `localStorage`. It has no build step, backend or framework. You can add tasks, track their status, filter the list by status, and delete tasks safely with an inline confirmation.

Repository: https://github.com/Ragini-prog-prog/tasklite-capstone

> Epic **EPMCDMETST-83634** scope delivered: **persistence warning banner** (when `localStorage` is unavailable) and **multi-tab synchronization** (via the browser `storage` event).

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [Data Model and Persistence](#data-model-and-persistence)
- [Accessibility](#accessibility)
- [Testing](#testing)
- [Project Structure](#project-structure)
- [Project Documentation](#project-documentation)
- [Known Limitations](#known-limitations)

---

## Features

| Area | Behavior |
|------|----------|
| **Add tasks** | Add with the **Add Task** button or the **Enter** key. Blank input is ignored. New tasks default to `Open`. |
| **Change status** | Each row has a status selector: `Open`, `In Progress`, `Done`. Each status has its own badge color. |
| **Delete with confirmation** | **Delete** switches the row to an inline **Confirm / Cancel** prompt that names the task. **Esc** cancels. |
| **Filter by status** | Filter the list by `All` (default), `Open`, `In Progress` or `Done`. Filtering only changes the view, never the stored data. |
| **Persistent filter** | The selected filter is restored after a reload. An invalid or missing value falls back to `All`. |
| **Filter-aware empty states** | `No tasks yet. Add one above!` when nothing is stored. `No tasks match this filter.` when tasks exist but none match. |
| **Safe deletion** | Tasks are removed by unique id, so tasks with duplicate names are never deleted by mistake. |
| **XSS-safe rendering** | All user text is rendered with `textContent`, never `innerHTML`. |
| **Resilient storage** | If `localStorage` is blocked, the app keeps working in memory. Stored data is validated and repaired on load. |

### Epic EPMCDMETST-83634 Enhancements (Persistence Warning + Multi-tab Sync)

The following enhancements were delivered under Epic **EPMCDMETST-83634**:

- **Persistence warning banner (localStorage unavailable)**
  - If the browser blocks or throws on `localStorage` access (for example, privacy mode, blocked storage, or strict settings), the app continues to function using in-memory state.
  - A visible warning banner is shown to make it explicit that changes will **not** persist after refresh/close while storage is unavailable.
  - If storage becomes available again, the banner is removed and persistence resumes.

- **Multi-tab synchronization**
  - When `localStorage` is available, updates made in one tab (add / delete / status change / filter change) are reflected in other open tabs of the same app via the browser `storage` event.
  - This keeps the task list and selected filter consistent across tabs without any backend.

- **Recommendation for multi-tab testing**
  - For the most reliable multi-tab behavior, serve the app over HTTP (see [Run the app](#run-the-app)) and open two tabs to the same origin.
  - Multi-tab sync may not behave consistently when opening the file directly via `file://`, depending on browser security policies.

---

## Tech Stack

- **HTML5**: a single file, `index.html`
- **Tailwind CSS**: loaded from `https://cdn.tailwindcss.com`
- **Vanilla JavaScript**: no frameworks or bundlers
- **Browser `localStorage`**: persistence
- **pytest + Playwright (Python)**: automated UI tests

---

## Getting Started

### Prerequisites

- A modern browser (Chrome, Edge, Firefox or Safari).
- An internet connection, because Tailwind is loaded from a CDN (see [Known Limitations](#known-limitations)).
- Optional: Node.js (to serve the app) and Python 3 (to run tests).

### Run the app

There is nothing to install or build.

**Option 1: open the file directly**

Open `index.html` in your browser.

> Note: Some browsers restrict `localStorage` (and/or multi-tab `storage` events) when opening a page via `file://`. If you want the most reliable persistence behavior and to validate multi-tab synchronization, use Option 2.

**Option 2: serve it locally over HTTP (recommended)**

Serving over HTTP gives the most consistent `localStorage` behavior across browsers, and is recommended when testing multi-tab sync and persistence.

```bash
# Node.js (no install needed)
npx --yes http-server . -p 8080

# or Python
python -m http.server 8080
```

Then open http://localhost:8080/ (in one or more tabs to test multi-tab sync).

---

## Usage

1. **Add a task**: type a name in the input and press **Enter** or click **Add Task**.
2. **Update progress**: use the status dropdown on a row to switch between `Open`, `In Progress` and `Done`.
3. **Filter**: use the **Filter** dropdown above the table to show only tasks with a given status. Choose `All` to see everything.
4. **Delete a task**:
   1. Click **Delete** on the row.
   2. Click **Confirm** to remove the task, or **Cancel** (or press **Esc**) to keep it.

Behavior to be aware of:

- Adding a task while a filter such as `Done` is active still saves the task. It stays hidden until the filter includes `Open` (or `All`).
- Changing a task's status under an active filter removes it from view if it no longer matches.
- Changing the filter closes any open delete confirmation.

---

## Data Model and Persistence

### Task object

```js
{ id: string, name: string, status: "Open" | "In Progress" | "Done" }
```

### `localStorage` keys

| Key | Value | Notes |
|-----|-------|-------|
| `tasklite.tasks` | JSON array of tasks | Always the **full** list, never the filtered view |
| `tasklite.filter` | `"All"`, `"Open"`, `"In Progress"` or `"Done"` | Invalid values fall back to `"All"` |

### Load-time normalization

When the app starts it validates stored tasks and repairs them where possible:

- Entries that are not objects, or that have a non-string `name`, are dropped.
- Missing, duplicate or legacy numeric ids are replaced or converted to strings, then saved so ids stay stable.
- A missing or unknown status becomes `Open`.

### ID generation

IDs come from `crypto.randomUUID()`. Where that is unavailable, a time-plus-random string is used instead, which avoids the collisions that a plain `Date.now()` can cause on rapid adds.

---

## Accessibility

- The task input has a screen-reader-only `<label>`, and the filter has a visible label.
- Row controls have descriptive names, such as `Delete task: {name}` and `Status for task: {name}`.
- The empty-state message uses `aria-live="polite"`, so changes are announced.
- Every control is reachable with **Tab**. **Enter** adds a task, and **Esc** cancels a pending delete.
- Focus moves to **Cancel** when a delete confirmation opens. After an action it returns to a nearby control.
- Interactive controls have a minimum 40px hit area and a visible focus ring.
- Status is always shown as text, so color is never the only signal.

---

## Testing

The automated suite uses **pytest** and **Playwright for Python**. Scenarios are described in `tests/task_lite.feature` (Gherkin), and each one is implemented in `tests/test_task_lite.py` with a reference to its JIRA story and acceptance criteria. The tests load `index.html` and assert on DOM, text and class names, so they don't depend on the Tailwind CDN being reachable.

Notes:

- **Gherkin alignment:** `tests/task_lite.feature` is the scenario source of truth; `tests/test_task_lite.py` contains the Playwright implementations for those scenarios.
- **Multi-tab synchronization** relies on the browser `storage` event, which is **origin-scoped**. For the most reliable multi-tab validation, serve the app over HTTP (for example `http://localhost:8080`) and open two tabs to the same URL.
- **`file://` vs HTTP:** depending on browser security policies, multi-tab sync may not behave consistently when opened via `file://`.
- The suite includes coverage for the **blocked `localStorage`** scenario (persistence warning / in-memory fallback behavior).

### Setup

```bash
pip install pytest pytest-playwright
playwright install chromium
```

### Run

```bash
pytest tests/test_task_lite.py            # headless
pytest tests/test_task_lite.py --headed   # watch the browser
pytest -m smoke                           # critical-path subset
pytest -m tasklite                        # all TaskLite UI tests
```

Markers are defined in `pytest.ini`: `tasklite` (UI tests) and `smoke` (quick critical-path subset).

---

## Project Structure

```text
.
├── index.html                       # The entire application (HTML + CSS + JS)
├── README.md
├── pytest.ini                       # pytest markers
├── tests/
│   ├── task_lite.feature            # Gherkin scenarios
│   └── test_task_lite.py            # Playwright (Python) tests
├── JIRA_BACKLOG.md                  # Gap analysis, epics, stories, acceptance criteria
├── IMPLEMENTATION_PLAN.md           # Implementation plan
├── DESIGN_SPEC.md                   # Wireframes, DOM spec, data flow, edge cases
├── CODE_REVIEW_REPORT.md            # Code review findings
├── DEPLOYMENT_VERIFICATION_LOG.md   # Local deployment checks
├── RELEASE_NOTES.md                 # Versioned summary of changes and enhancements delivered
└── CONFLUENCE_SUMMARY.md            # High-level project summary for stakeholders (Confluence-style)
```

---

## Project Documentation

| Document | Purpose |
|----------|---------|
| [JIRA_BACKLOG.md](./JIRA_BACKLOG.md) | Analysis of the original app, plus two epics (Task Deletion, Status Filtering) with stories, acceptance criteria and estimates |
| [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md) | Scope, design decisions, step-by-step implementation and a manual test checklist |
| [DESIGN_SPEC.md](./DESIGN_SPEC.md) | Wireframes, component and DOM specification, data flow, empty-state rules, accessibility and edge cases |
| [CODE_REVIEW_REPORT.md](./CODE_REVIEW_REPORT.md) | Review of the implementation |
| [DEPLOYMENT_VERIFICATION_LOG.md](./DEPLOYMENT_VERIFICATION_LOG.md) | Results of the local deployment verification |
| [RELEASE_NOTES.md](./RELEASE_NOTES.md) | Versioned summary of changes and enhancements delivered (includes Epic **EPMCDMETST-83634** scope) |
| [CONFLUENCE_SUMMARY.md](./CONFLUENCE_SUMMARY.md) | High-level project summary for stakeholder documentation (Confluence-style) |

### Delivered scope

| Epic | Stories |
|------|---------|
| Task Deletion | Delete a task, confirm before deleting, empty state after deletion |
| Status Filtering | Change a task's status (prerequisite), filter by status, filtered empty state, remember the selected filter |

---

## Known Limitations

- **Internet required for styling.** Tailwind is loaded from a CDN, so the page is unstyled offline. For offline use, replace the CDN script with a built Tailwind CSS file.
- **No duplicate prevention or input length limit.** Duplicate names are allowed, and deletion stays safe because it works by id.
- **Browser-local data only.** Tasks live in one browser's `localStorage`. There is no backend, sync, or user accounts.
- **Single-file architecture.** This is easy to deploy, but a larger codebase would need to be split into modules.
