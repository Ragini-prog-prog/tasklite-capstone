# CONFLUENCE_SUMMARY — TaskLite Reliability KB (Epic EPMCDMETST-83634)

> **Confluence-ready KB page content** (copy/paste into Confluence).  
> Epic: **EPMCDMETST-83634** — TaskLite Reliability Enhancements.

---

## Purpose

This knowledge base (KB) page documents the reliability improvements delivered under Epic **EPMCDMETST-83634** for the TaskLite single-page application (static `index.html`):
- Warn users when browser persistence (`localStorage`) is unavailable or blocked.
- Keep multiple open browser tabs consistent using the browser `storage` event.
- Prevent stale, multi-tab delete confirmation states from causing confusing UX.

---

## Scope

### In scope
- **Persistence warning banner** shown when `localStorage.setItem` fails while saving tasks and/or filter.
- **In-memory continuity**: the app continues to function even when persistence fails (changes still apply in the current session).
- **Multi-tab synchronization**:
  - Tasks synchronized across tabs when `tasklite.tasks` changes.
  - Filter synchronized across tabs when `tasklite.filter` changes.
- **Multi-tab safe delete confirmation**: if a task under delete confirmation is removed/changed from another tab, the confirmation UI is closed/reset to prevent stale actions.

### Out of scope
- Backend synchronization, user accounts, or server-side persistence.
- Build tooling or bundling changes (app remains a single-file static SPA).
- Offline-first caching strategies (Service Worker, IndexedDB, etc.).

---

## Functional requirements (FRD addendum)

### FR-83634-1 — Warn on persistence write failure
When saving tasks or filter fails, the system shall display a **non-blocking warning** indicating changes may not be saved.

### FR-83634-2 — Continue to operate without persistence
If persistence is unavailable, the system shall allow adding, editing, filtering, and deleting tasks **in-session**.

### FR-83634-3 — Clear warning on recovery
After persistence becomes available again and a **subsequent save succeeds**, the system shall clear the warning.

### FR-83634-4 — Multi-tab sync for tasks
When the tasks storage key changes in one tab, other tabs shall **reload tasks and re-render**.

### FR-83634-5 — Multi-tab sync for filter
When the filter storage key changes in one tab, other tabs shall **update the current filter and re-render**.

### FR-83634-6 — Multi-tab safe delete confirmation
If the task currently under delete-confirmation disappears due to updates from another tab, the confirmation UI shall be **closed/reset**.

---

## UX behavior

### Persistence warning banner behavior
- Displayed when `localStorage.setItem(...)` fails (e.g., storage blocked, quota exceeded, privacy restrictions).
- Non-blocking: user actions (add/edit/delete/filter) still update the UI immediately using in-memory state.
- Cleared only when:
  1) persistence becomes available again, **and**
  2) a subsequent write succeeds (tasks and/or filter).
- Accessibility:
  - Banner should be exposed as an ARIA live region (or equivalent) to announce the warning to assistive technologies.

### Multi-tab synchronization behavior
- When **Tab A** adds/updates/deletes a task, **Tab B** automatically reflects the new task list.
- When **Tab A** changes Filter, **Tab B** automatically updates the current filter.
- If **Tab B** is showing delete confirmation for a task and **Tab A** deletes that task:
  - Tab B closes/resets the delete confirmation UI to avoid stale confirmations on non-existent entities.
- Implementation mechanism: browser `storage` event reacting to changes on the keys listed below.

---

## Data model + persistence

### Task object
```json
{ "id": "string", "name": "string", "status": "Open" | "In Progress" | "Done" }
```

### Storage keys (localStorage)
| Key | Value | Notes |
|-----|-------|------|
| `tasklite.tasks` | JSON array of Task objects | Source of truth for persisted tasks |
| `tasklite.filter` | `All` / `Open` / `In Progress` / `Done` | Persisted UI filter selection |

### Persistence strategy (high-level)
- Reads:
  - On app start, load tasks and filter from `localStorage` (when available).
- Writes:
  - On any task mutation (add/edit/status change/delete) attempt `localStorage.setItem('tasklite.tasks', JSON.stringify(tasks))`.
  - On filter change attempt `localStorage.setItem('tasklite.filter', filter)`.
- Failure mode:
  - If `setItem` throws, set the warning banner and continue using in-memory state.

---

## Test coverage / traceability

### Automated test suites
- `tests/task_lite.feature`
  - Gherkin scenarios covering:
    - Persistence warning shown when storage writes fail.
    - Multi-tab synchronization for tasks and filter.
    - Delete-confirmation reset when task is removed from another tab.
- `tests/test_task_lite.py`
  - Playwright (Python) automation implementing:
    - UI flows for add/edit/delete/filter.
    - Blocked-storage / failing `localStorage` write simulation and banner assertions.
    - Multi-tab behaviors (storage propagation) and stale-confirmation protection.

> Note: If a TypeScript Playwright suite exists on a branch, ensure its execution is documented in CI and referenced from `README.md`. The repo currently documents the Python suite.

---

## Deployment / Runbook

### What is deployed
- Static SPA served from repo root (`index.html`).
- No backend services are required.

### How to run locally (recommended)
To reliably validate persistence + multi-tab behavior you should serve the files over HTTP (not `file://`) to ensure consistent browser storage behavior:

- Node:
  - `npx --yes http-server . -p 8080`
- Python:
  - `python -m http.server 8080`

Then open:
- `http://localhost:8080/` in two separate tabs/windows to validate multi-tab sync.

### Operational verification checklist
- Persistence warning:
  - Simulate blocked storage (browser settings or automated test) and verify banner appears on attempted saves.
  - Restore storage availability and verify banner clears after a successful subsequent save.
- Multi-tab sync:
  - In Tab A, add/update/delete a task; verify Tab B updates automatically.
  - In Tab A, change filter; verify Tab B updates automatically.
  - In Tab B, open delete confirmation; in Tab A delete the same task; verify Tab B closes the confirmation UI.

---

## Known issues / follow-ups
- Verify warning clearing behavior does not clear prematurely on partial persistence recovery (e.g., tasks write succeeds but filter write still fails, or vice versa).
- Improve narrow-screen layout to prevent table/action clipping.
- Tailwind CDN dependency prevents fully offline styled usage (consider vendoring or build step if offline is required).

---

## SDLC artifact index (repo links)
- `README.md` — user/developer overview, run + test instructions
- `JIRA_BACKLOG.md` — backlog analysis, stories, ACs
- `IMPLEMENTATION_PLAN.md` — plan + manual checklist
- `DESIGN_SPEC.md` — data model, UI/DOM spec, data flow, a11y
- `CODE_REVIEW_REPORT.md` — review findings and verdict
- `DEPLOYMENT_VERIFICATION_LOG.md` — local deployment verification
- `RELEASE_NOTES.md` — release note for this epic
- `tests/task_lite.feature` — Gherkin scenarios
- `tests/test_task_lite.py` — automated Playwright tests (Python)
