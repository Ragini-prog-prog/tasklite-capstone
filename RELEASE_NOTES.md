# Release Notes — Epic EPMCDMETST-83634 (TaskLite)

**Epic:** EPMCDMETST-83634  
**Branch:** `feature/epmcdmetst-83634-persistence-warning-multitab-sync`  
**App:** TaskLite (static single-file SPA: `index.html`)  

> Note: This repository also contains earlier SDLC artifacts for Task Deletion and Status Filtering (TL-1 / TL-20). This release note focuses on the **Epic EPMCDMETST-83634** enhancements: **persistence warning UX** and **multi-tab synchronization**.

---

## Summary
This release improves TaskLite’s robustness when browser persistence is unavailable and ensures multiple open tabs stay consistent.

### Key outcomes
- **Persistence warning banner** informs users when `localStorage` writes fail so they understand that changes may not survive reload.
- **Multi-tab synchronization** keeps tasks and filter state consistent across open tabs using the browser `storage` event.

---

## What changed

### 1) Persistence warning banner
When saving tasks or filter preferences fails due to blocked storage, quota errors, or other `localStorage` write failures, TaskLite displays a warning banner.

- App remains usable in-session (in-memory state continues to work).
- Banner clears after persistence is available again and a subsequent save succeeds.

**User impact:** reduces confusion where the UI appears to work, but data is lost after refresh.

### 2) Multi-tab synchronization (tasks + filter)
TaskLite now synchronizes state across multiple open tabs/windows:

- Task list changes (add, delete, status updates) synchronize across tabs.
- Filter selection changes synchronize across tabs.
- Delete-confirmation UI is reset if the underlying task is removed in another tab, preventing stale confirmations.

**User impact:** prevents stale state overwriting (e.g., one tab re-saving an outdated list after another tab changed it).

---

## Technical details

### Storage keys
- `tasklite.tasks` — array of `{ id: string, name: string, status: "Open"|"In Progress"|"Done" }`
- `tasklite.filter` — `"All"|"Open"|"In Progress"|"Done"`

### Sync mechanism
- A browser `storage` event listener monitors changes to the above keys.
- On relevant change, the app reloads from storage and re-renders the UI.

---

## Verification

### Automated tests (repo reality)
- **Gherkin:** `tests/task_lite.feature` includes scenarios for persistence failure UX and cross-tab sync.
- **Pytest + Playwright (Python):** `tests/test_task_lite.py` covers:
  - blocked/failed persistence fallback (in-memory mode continues working)
  - core UI flows (add/update/delete tasks, filtering)
  - synchronization behavior via `storage` event–driven reloads (where exercised by the suite)

> The repo’s documented E2E automation uses **pytest + Playwright (Python)** (not Playwright TypeScript).

### Local deployment notes
TaskLite is a static `index.html` SPA and can be served by any static file server.

- See `DEPLOYMENT_VERIFICATION_LOG.md` for local HTTP serving checks and environment notes.

---

## Backward compatibility / migrations
- Existing stored tasks remain supported.
- Load-time normalization continues to repair invalid stored entries.

---

## Known issues / follow-ups
- Consider refining banner-clearing logic to avoid false clearing when only one key (tasks vs filter) resumes persisting.
- Consider improving narrow-screen table layout (clipping risk) per `CODE_REVIEW_REPORT.md`.
- Tailwind is loaded from a CDN; offline use requires bundling Tailwind CSS locally.
