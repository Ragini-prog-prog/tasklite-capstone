# Release Notes — Epic EPMCDMETST-83634 (TaskLite)

**Epic:** EPMCDMETST-83634  
**Branch:** `feature/epmcdmetst-83634-persistence-warning-multitab-sync`  
**App:** TaskLite (single-file SPA: `index.html`)  

> Note: This repository also contains earlier SDLC artifacts for Task Deletion and Status Filtering (TL-1 / TL-20). This release note focuses on the **Epic EPMCDMETST-83634** enhancements: **persistence warning UX** and **multi-tab synchronization**.

---

## Summary
This release improves TaskLite’s robustness when browser persistence is unavailable and ensures multiple open tabs stay consistent.

### Key outcomes
- **Persistence warning banner** informs users when `localStorage` writes fail so they understand that changes may not survive reload.
- **Multi-tab synchronization** updates tasks and filter state across open tabs using the browser `storage` event.

---

## What changed

### 1) Persistence warning banner
- When saving tasks or filter preferences fails due to blocked storage, quota errors, or other `localStorage` write failures, TaskLite displays a warning banner.
- The application remains usable in-session (in-memory state continues to work).
- The banner clears after persistence is available again and a subsequent save succeeds.

**User impact:** reduces confusion where UI appears to work but data is lost after refresh.

### 2) Multi-tab task + filter synchronization
- Task list changes (add, delete, status updates) are synchronized across tabs.
- Filter selection changes are synchronized across tabs.
- Delete-confirmation UI is reset if the underlying task is removed in another tab, preventing stale confirmations.

**User impact:** prevents stale state overwriting (e.g., a second tab re-saving an outdated list).

---

## Technical details

### Persistence keys
- `tasklite.tasks` — array of `{ id: string, name: string, status: "Open"|"In Progress"|"Done" }`
- `tasklite.filter` — `"All"|"Open"|"In Progress"|"Done"`

### Sync mechanism
- Browser `storage` event listener monitors changes to the above keys.
- On relevant change, the app reloads from storage and re-renders.

---

## Verification

### Automated tests
- **Gherkin:** `tests/task_lite.feature` includes scenarios for persistence failure UX and cross-tab sync.
- **Playwright (Python):** `tests/test_task_lite.py` covers blocked-storage fallback (in-memory mode) and core UI flows.

> If additional Playwright (TypeScript) tests exist in the PR branch, ensure they are included in your CI execution plan. This repo’s README currently documents the Python Playwright suite.

### Local deployment verification
- See `DEPLOYMENT_VERIFICATION_LOG.md` for HTTP-level local serving checks and environment notes.

---

## Backward compatibility / migrations
- Existing stored tasks are still supported.
- Load-time normalization continues to repair invalid stored entries.

---

## Known issues / follow-ups
- Consider refining banner-clearing logic to avoid false clearing when only one key (tasks vs filter) resumes persisting.
- Consider improving narrow-screen table layout (clipping risk) per `CODE_REVIEW_REPORT.md`.
- Tailwind is loaded from a CDN; offline use requires bundling Tailwind CSS locally.
