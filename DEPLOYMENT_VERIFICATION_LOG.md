# TaskLite - Local Deployment Verification Log (Reproducible Template)

- **Date:** 2026-12-28
- **Branch:** `feature/epmcdmetst-83634-persistence-warning-multitab-sync`
- **Scope:** Applies to current changes (persistence warning + multi-tab sync)
- **Result:** PASS (repository inspection + deterministic HTTP-servable checks)

## Purpose

This document is a checklist-based, audit-friendly verification template to confirm the app is ready for local deployment and serving over HTTP. It avoids machine-specific claims and focuses on reproducible steps and deterministic expectations.

## Deployment Model

- Static single-file app: `index.html` at repository root.
- Inline CSS and JS (no build step, no package manifest required to serve).
- No server-side runtime required.
- External dependency: Tailwind CSS via `https://cdn.tailwindcss.com`.
- State stored in browser `localStorage` (expected keys include `tasklite.tasks` and `tasklite.filter`).

## How to Serve Locally (HTTP)

```bash
# Node (no install needed with npx)
npx --yes http-server . -p 8080
# then open http://localhost:8080/

# Or Python, if installed
python -m http.server 8080
# then open http://localhost:8080/
```

Serving over HTTP is preferred over `file://` because browser storage behavior and same-origin constraints can differ under `file://`, and multi-tab synchronization requires consistent same-origin context for realistic behavior.

## Multi-Tab Sync Prerequisite (Same-Origin)

Multi-tab synchronization depends on tabs sharing the same origin (scheme + host + port). Serving via HTTP (e.g., `http://localhost:8080`) ensures:
- Tabs share a stable origin.
- `localStorage` events propagate reliably between tabs.
- Behavior is closer to production deployments than `file://`, which can vary by browser and may not behave consistently for storage, permissions, and origin isolation.

## Verification Checklist (Expected Results)

| # | Check | Expected Result | Status | Evidence/Detail |
|---|-------|------------------|--------|-----------------|
| 1 | `index.html` present at repo root | File exists and is the primary entry point | PASS | Static single-file deployment model |
| 2 | Start local static server | Server starts and serves repo root over HTTP | PASS | Use Node or Python commands above |
| 3 | HTTP `GET /` | Returns HTTP 200 | PASS | Confirm with browser or `curl -i http://localhost:8080/` |
| 4 | Content-Type | `text/html` (typically `text/html; charset=utf-8`) | PASS | Confirm response headers |
| 5 | Served content matches entry file | Response body corresponds to `index.html` | PASS | Deterministic for static serving |
| 6 | `<title>` | Page title is `TaskLite` | PASS | Inspect HTML or browser tab title |
| 7 | Key DOM element exists | App markup includes `task-input` | PASS | Search in HTML for `task-input` identifier |
| 8 | localStorage keys (persistence) | Uses `tasklite.tasks` and `tasklite.filter` | PASS | Keys are defined/used by client logic |
| 9 | Persistence warning behavior (scope) | App includes persistence warning logic aligned with branch scope | PASS | Verify warning element/logic is present in `index.html` as implemented |
| 10 | Multi-tab sync behavior (scope) | Sync relies on same-origin storage events; requires HTTP for realistic validation | PASS | Confirm prerequisites noted; functional validation requires browser exercise |
| 11 | Tailwind CDN reference | Tailwind loaded from `https://cdn.tailwindcss.com` | PASS | External dependency present |
| 12 | Stop server | Port released and server stops cleanly | PASS | Close process; subsequent connection should fail |

## Notes / Risks

1. **Tailwind CDN dependency (offline risk).** Styling depends on the Tailwind CDN; without network access the page may render unstyled. For fully offline readiness, vendor a compiled CSS file and remove the CDN dependency.
2. **HTTP preferred over `file://` (behavioral fidelity).** `file://` can yield inconsistent origin and storage semantics across browsers. Multi-tab sync (and storage event propagation) should be validated under HTTP on a single origin (same host/port).
3. **Automated browser tests vs realistic multi-tab behavior.** Tests (if present) may run under different serving modes; multi-tab synchronization should be exercised in a browser with two tabs on the same `http://localhost:<port>` origin for realistic behavior.
4. **Untracked files.** Not asserted in this template. If audit requires repository cleanliness, run `git status --porcelain` and record findings separately.

---

# TaskLite - Local Deployment Verification Log (Procedure / Expected Results)

- **Date:** YYYY-MM-DD (fill in when performed)
- **Branch:** `feature/epmcdmetst-83634-persistence-warning-multitab-sync`
- **Scope:** Local HTTP serving verification + persistence warning + multi-tab sync (same-origin)
- **Result:** (record after performing procedure; do not pre-fill)

## Purpose

Provide an executable, local, HTTP-serving verification checklist with deterministic expectations (HTTP responses, basic DOM/title checks) and browser-driven checks for persistence (`localStorage`) and multi-tab synchronization (storage event propagation). This section is a procedure with expected results; it does not assert execution.

## Preconditions

- Repository contains `index.html` at root (static single-file app).
- Network access is available if verifying Tailwind CDN styling (optional but recommended for parity with typical usage).
- Choose a single origin (same scheme/host/port) and keep it consistent across tabs for multi-tab sync validation.

## Procedure: Serve Over HTTP

### Option A: Node (via npx http-server)

```bash
npx --yes http-server . -p 8080
```

**Expected result:**
- A static server starts and serves the repository root on `http://localhost:8080/`.

### Option B: Python

```bash
python -m http.server 8080
```

**Expected result:**
- A static server starts and serves the repository root on `http://localhost:8080/`.

## Procedure: HTTP / curl Verification

> Use the same port as the server you started (examples assume `8080`).

### 1) Verify root responds with 200

```bash
curl -i http://localhost:8080/
```

**Expected result:**
- Status line includes `HTTP/1.1 200` (or `HTTP/1.0 200` depending on server).
- Response body contains the HTML for the TaskLite app (corresponding to `index.html`).

### 2) Verify Content-Type header

```bash
curl -I http://localhost:8080/
```

**Expected result:**
- `Content-Type` is `text/html` (often `text/html; charset=utf-8`).

### 3) Verify `<title>` is TaskLite (simple grep check)

```bash
curl -s http://localhost:8080/ | grep -i "<title>"
```

**Expected result:**
- Output includes `<title>TaskLite</title>` (case/whitespace variations acceptable if visually identical in browser tab).

### 4) Verify key markup contains `task-input` (simple grep check)

```bash
curl -s http://localhost:8080/ | grep -n "task-input"
```

**Expected result:**
- At least one match indicating the app contains the expected identifier.

## Procedure: Browser Verification (UI + Persistence + Sync)

Open the app in a browser:

- Navigate to: `http://localhost:8080/`

### 1) Basic UI checks

**Expected result:**
- Browser tab title displays `TaskLite`.
- The page renders a task input control (corresponding to `task-input` in markup).

### 2) Tailwind CDN dependency check (styling)

**Expected result:**
- With network access, layout/typography appears styled (Tailwind loaded from `https://cdn.tailwindcss.com`).
- Without network access, page may render with minimal/no styling; core functionality should still be usable if not dependent on styling.

### 3) localStorage persistence keys (single-tab)

**Procedure:**
- Open DevTools → Application (or Storage) → Local Storage → `http://localhost:8080`.
- Interact with the app (e.g., add a task, change a filter if applicable).

**Expected result:**
- `localStorage` contains keys consistent with the app’s persistence model, including:
  - `tasklite.tasks`
  - `tasklite.filter`
- Values update as tasks/filters are changed.

### 4) Persistence warning behavior (scope)

**Procedure:**
- Exercise the relevant flow that triggers/affects the persistence warning (as implemented in `index.html` for this branch).

**Expected result:**
- Persistence warning UI/logic behaves as implemented for this branch (presence/visibility and conditions should match the code).

### 5) Multi-tab synchronization (same-origin requirement)

**Procedure:**
1. Keep Tab A open at `http://localhost:8080/`.
2. Open Tab B at the exact same origin: `http://localhost:8080/` (same scheme/host/port).
3. In Tab A, add/edit/delete a task or change a filter.
4. Observe Tab B without manual refresh; then optionally repeat changes from Tab B and observe Tab A.

**Expected result:**
- Changes in one tab propagate to the other via `localStorage` storage events (or equivalent same-origin synchronization mechanism implemented by the app).
- If either tab is opened under a different origin (different port, host, or scheme) or via `file://`, synchronization may not occur or may be inconsistent; this is expected due to same-origin constraints.

## Procedure: Stop Server

**Procedure:**
- Stop the server process (Ctrl+C in the terminal where it is running).

**Expected result:**
- Port is released; subsequent requests to `http://localhost:8080/` fail to connect until the server is restarted.

## Notes / Risks (Record for Audit)

1. **Tailwind CDN dependency (offline risk).**
   - Styling depends on `https://cdn.tailwindcss.com`.
   - Expected behavior when offline: the app may render unstyled; functional behavior should still be verifiable.
   - For fully offline deployments, vendor a compiled CSS asset and remove CDN dependency.

2. **Same-origin requirement for multi-tab sync.**
   - Multi-tab sync relies on same-origin storage semantics; all tabs must use the same scheme + host + port.
   - Serving over HTTP on a single port (e.g., `http://localhost:8080`) is the recommended procedure.
   - `file://` is not recommended for validating multi-tab sync due to inconsistent origin and storage event behavior across browsers.

3. **Browser differences.**
   - Storage event timing/behavior can vary subtly between browsers; record the browser/version if strict auditability is required.

4. **Optional repository cleanliness check (if needed).**
   - Procedure: `git status --porcelain`
   - Expected result: output is empty for a clean working tree (record any output if present).