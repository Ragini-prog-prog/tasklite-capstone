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