# TaskLite — Local Deployment Runbook (HTTP)

This repository is a **static, single-page application** implemented entirely in `index.html` (inline CSS/JS). There is **no build step** and **no backend**.

## Quick start (recommended: serve over HTTP)

Serving over HTTP ensures consistent `localStorage` behavior across browsers and enables realistic **multi-tab sync** testing (two tabs must share the **same origin**).

### Option A — Node.js (no install)

```bash
# from the repo root
npx --yes http-server . -p 8080 -c-1

# open in your browser
# http://localhost:8080/
```

### Option B — Python

```bash
# from the repo root
python3 -m http.server 8080

# open in your browser
# http://localhost:8080/
```

## What to verify manually (smoke)

1. **Page loads** at `http://localhost:8080/`.
2. **Title** shows **TaskLite**.
3. Add a task:
   - Type a name in the input.
   - Click **Add Task**.
   - Verify it appears in the table with status **Open**.
4. **Persistence**:
   - Refresh the page.
   - Verify tasks are still present.
5. **Filter persistence**:
   - Select a filter (e.g., `Done`).
   - Refresh.
   - Verify filter selection is restored.
6. **Multi-tab sync** (same origin):
   - Open the app in **two tabs** at the same URL.
   - Add a task in Tab A.
   - Verify it appears in Tab B without refresh.

## Automated tests

### Python (pytest + Playwright)

> Note: these tests currently open `index.html` via `file://`, so no server is required for the Python suite.

```bash
pip install -r requirements.txt  # if present
# OR
pip install pytest pytest-playwright
playwright install chromium

pytest -q
```

If you want tests to run against HTTP instead of `file://`, update `APP_URL` in `tests/test_task_lite.py` accordingly.

---

## Troubleshooting

- **Unstyled page**: Tailwind is loaded via CDN (`https://cdn.tailwindcss.com`). You need internet access for styling.
- **Multi-tab sync not working**: ensure both tabs are on the **same origin** (e.g., both `http://localhost:8080/`).
- **Port already in use**: change `8080` to any available port.
