# Confluence — Epic EPMCDMETST-83634 Documentation Pack

> Copy/paste-ready Confluence content for TaskLite enhancements.

---

## 1) Page: Release Summary — EPMCDMETST-83634

### Overview
Epic **EPMCDMETST-83634** improves TaskLite’s reliability in real-world browser conditions:
- Users are warned when persistence is unavailable.
- Multiple open tabs remain consistent (no stale overwrites).

### Scope
**In scope**
- Persistence warning banner shown when `localStorage` writes fail.
- Multi-tab synchronization of tasks and filter via the browser `storage` event.
- Multi-tab safe delete-confirmation UX (prevents stale confirm state).

**Out of scope**
- Backend sync/accounts.
- Build tooling changes (still a single-file static SPA).

### User-facing behavior
#### Persistence warning banner
- Displayed when `localStorage.setItem` fails while saving tasks or filter.
- App continues to work in-memory (changes visible immediately).
- Banner is cleared after persistence is available again and a subsequent save succeeds.

#### Multi-tab synchronization
- When Tab A adds/updates/deletes a task, Tab B updates automatically.
- When Tab A changes the Filter, Tab B updates automatically.
- If Tab B is showing delete confirmation for a task that Tab A deletes, Tab B closes the confirmation UI.

### Data model + persistence
**Task object**
```
{ id: string, name: string, status: "Open" | "In Progress" | "Done" }
```

**localStorage keys**
| Key | Value |
|-----|-------|
| `tasklite.tasks` | JSON array of tasks |
| `tasklite.filter` | `All` / `Open` / `In Progress` / `Done` |

### Test evidence / traceability
**Automated suites**
- `tests/task_lite.feature` — scenarios for persistence warning and multi-tab sync.
- `tests/test_task_lite.py` — Playwright (Python) implementation of UI flows and blocked-storage fallback.

**Note:** If TypeScript Playwright tests are included in the PR branch, ensure execution is documented in the CI plan. The repo README currently documents the Python suite.

### Deployment
- Static app served from repo root (`index.html`).
- Recommended local serving (consistent storage + multi-tab):
  - `npx --yes http-server . -p 8080`
  - or `python -m http.server 8080`

### Known issues / follow-ups
- Banner-clearing should be verified to avoid clearing on partial persistence recovery (tasks vs filter).
- Improve narrow-screen layout to prevent table/action clipping.
- Tailwind CDN dependency prevents fully offline styled usage.

---

## 2) Page: FRD Addendum — Reliability Enhancements (EPMCDMETST-83634)

### Problem statement
Users can experience:
- Silent persistence failures (storage blocked/quota), causing changes to disappear after reload.
- Conflicting state across multiple tabs, where one tab overwrites another tab’s changes.

### Functional requirements

**FR-83634-1 — Warn on persistence write failure**
- When saving tasks or filter fails, the system shall display a non-blocking warning indicating changes may not be saved.

**FR-83634-2 — Continue to operate without persistence**
- If persistence is unavailable, the system shall allow adding, editing, filtering, and deleting tasks in-session.

**FR-83634-3 — Clear warning on recovery**
- After persistence becomes available and a subsequent save succeeds, the system shall clear the warning.

**FR-83634-4 — Multi-tab sync for tasks**
- When the tasks key changes in one tab, other tabs shall reload tasks and re-render.

**FR-83634-5 — Multi-tab sync for filter**
- When the filter key changes in one tab, other tabs shall update the current filter and re-render.

**FR-83634-6 — Multi-tab safe delete confirmation**
- If the task under delete-confirmation disappears due to updates from another tab, confirmation UI shall be closed/reset.

### Non-functional requirements
- **NFR-1:** No XSS: user-entered task names must render using `textContent`.
- **NFR-2:** Accessibility: warning banner should be announced via ARIA live region.

### Acceptance tests
Mapped to:
- `tests/task_lite.feature` scenarios tagged for persistence + multi-tab behavior
- Playwright tests in `tests/test_task_lite.py`

---

## 3) SDLC Artifact Index (repo links)
- `README.md` — user/developer overview, run + test instructions
- `JIRA_BACKLOG.md` — backlog analysis, stories, ACs
- `IMPLEMENTATION_PLAN.md` — plan + manual checklist
- `DESIGN_SPEC.md` — data model, UI/DOM spec, data flow, a11y
- `CODE_REVIEW_REPORT.md` — review findings and verdict
- `DEPLOYMENT_VERIFICATION_LOG.md` — local deployment verification
- `RELEASE_NOTES.md` — release note for this epic (added in this workflow)
- `tests/task_lite.feature` — Gherkin scenarios
- `tests/test_task_lite.py` — automated Playwright tests (Python)
