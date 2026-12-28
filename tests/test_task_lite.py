"""
Automated Playwright (Python, sync API) tests for TaskLite (index.html).

Each test maps to a scenario in task_lite.feature; the JIRA story/AC is noted
in the docstring.

Setup:
    pip install pytest pytest-playwright
    playwright install chromium

Run (from the repo root):
    pytest tests/test_task_lite.py --headed      # watch it run
    pytest tests/test_task_lite.py               # headless
    pytest tests/test_task_lite.py -m smoke      # smoke subset

Notes:
- The page is opened via file:// so no server is needed.
- Tailwind is loaded from a CDN in index.html; the tests assert on DOM, text
  and class names, so they do not depend on the CDN being reachable.
"""

import json
import re
from pathlib import Path

import pytest
from playwright.sync_api import Page, expect

APP_URL = (Path(__file__).resolve().parent.parent / "index.html").as_uri()

TASKS_KEY = "tasklite.tasks"
FILTER_KEY = "tasklite.filter"

MSG_NO_TASKS = "No tasks yet. Add one above!"
MSG_NO_MATCH = "No tasks match this filter."

pytestmark = pytest.mark.tasklite


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
class TaskLite:
    """Small page object wrapping the TaskLite UI."""

    def __init__(self, page: Page):
        self.page = page
        self.input = page.locator("#task-input")
        self.add_button = page.locator("#add-button")
        self.filter = page.locator("#status-filter")
        self.rows = page.locator("#task-body tr")
        self.empty_message = page.locator("#empty-message")

        # Warning / banner selectors: tolerate DOM differences by probing several
        # likely targets. Tests will assert visibility/text when applicable.
        self.persistence_banner = page.locator(
            "#persistence-warning, #storage-warning, #warning-banner, #banner, "
            "[data-testid='persistence-warning'], [data-testid='storage-warning'], "
            "[role='alert']"
        )

    # -- navigation / seeding ------------------------------------------------
    def open_clean(self):
        self.page.goto(APP_URL)
        self.page.evaluate("localStorage.clear()")
        self.page.reload()

    def seed(self, tasks, filter_value=None):
        """Seed tasks as [(name, status), ...] into localStorage and reload."""
        data = [
            {"id": f"seed-{i}", "name": name, "status": status}
            for i, (name, status) in enumerate(tasks)
        ]
        self.seed_raw(json.dumps(data), filter_value)

    def seed_raw(self, raw_tasks_json, filter_value=None):
        self.page.evaluate(
            """([tasksKey, filterKey, raw, filterValue]) => {
                localStorage.setItem(tasksKey, raw);
                if (filterValue !== null) localStorage.setItem(filterKey, filterValue);
            }""",
            [TASKS_KEY, FILTER_KEY, raw_tasks_json, filter_value],
        )
        self.page.reload()

    def refresh(self):
        self.page.reload()

    # -- actions ---------------------------------------------------------------
    def add_task(self, name):
        self.input.fill(name)
        self.add_button.click()

    def row(self, name):
        """Row whose Task cell text exactly equals `name`."""
        return self.rows.filter(
            has=self.page.locator(
                "td:first-child", has_text=re.compile(rf"^{re.escape(name)}$")
            )
        )

    def delete_button(self, name):
        return self.page.get_by_role("button", name=f"Delete task: {name}")

    def click_delete(self, name):
        self.delete_button(name).first.click()

    def confirm_delete(self):
        self.page.get_by_role("button", name="Confirm", exact=True).click()

    def cancel_delete(self):
        self.page.get_by_role("button", name="Cancel", exact=True).click()

    def set_status(self, name, status):
        self.row(name).locator("select").select_option(status)

    def select_filter(self, value):
        self.filter.select_option(value)

    # -- queries ---------------------------------------------------------------
    def visible_names(self):
        return [
            t.strip() for t in self.rows.locator("td:first-child").all_inner_texts()
        ]

    def status_of(self, name):
        return self.row(name).locator("select").input_value()

    def stored_tasks(self):
        return self.page.evaluate(
            "(key) => JSON.parse(localStorage.getItem(key) || '[]')", TASKS_KEY
        )

    # -- assertions ------------------------------------------------------------
    def expect_task(self, name, status):
        expect(self.row(name)).to_have_count(1)
        expect(self.row(name).locator("select")).to_have_value(status)

    def expect_visible_tasks(self, names):
        expect(self.rows).to_have_count(len(names))
        assert self.visible_names() == list(names)

    # -- banner expectations ---------------------------------------------------
    def expect_persistence_banner_visible(self):
        # Use first match to avoid strict mode when multiple selector branches match.
        expect(self.persistence_banner.first).to_be_visible(timeout=5000)

    def expect_persistence_banner_hidden(self):
        # Not all apps remove the node; allow either detached or hidden.
        expect(self.persistence_banner.first).not_to_be_visible(timeout=5000)

    def persistence_banner_count(self):
        return self.persistence_banner.count()


def break_local_storage_set_item(page: Page, message="QuotaExceededError: test"):
    """Make localStorage.setItem throw for this page until restored."""
    page.evaluate(
        """(msg) => {
            window.__tl_origSetItem = window.__tl_origSetItem || localStorage.setItem.bind(localStorage);
            localStorage.setItem = function() { throw new Error(msg); };
        }""",
        message,
    )


def restore_local_storage_set_item(page: Page):
    """Restore localStorage.setItem if previously patched."""
    page.evaluate(
        """() => {
            if (window.__tl_origSetItem) {
                localStorage.setItem = window.__tl_origSetItem;
            }
        }"""
    )


@pytest.fixture
def app(page: Page) -> TaskLite:
    """TaskLite opened with no saved data (Gherkin Background)."""
    tl = TaskLite(page)
    tl.open_clean()
    return tl


# ---------------------------------------------------------------------------
# Baseline: adding tasks
# ---------------------------------------------------------------------------
@pytest.mark.smoke
def test_add_task_with_button(app):
    """Scenario: Add a task with the Add Task button"""
    app.add_task("Buy milk")
    app.expect_task("Buy milk", "Open")
    expect(app.input).to_have_value("")


def test_add_task_with_enter(app):
    """Scenario: Add a task by pressing Enter"""
    app.input.fill("Pay rent")
    app.input.press("Enter")
    app.expect_task("Pay rent", "Open")


def test_blank_task_is_rejected(app):
    """Scenario: Blank task names are rejected"""
    app.add_task("   ")
    expect(app.rows).to_have_count(0)
    expect(app.empty_message).to_have_text(MSG_NO_TASKS)


def test_task_name_is_rendered_as_text(app):
    """Scenario: Task names are rendered as text, not HTML"""
    payload = "<b>bold</b><img src=x onerror=alert(1)>"
    app.add_task(payload)
    cell = app.rows.first.locator("td").first
    expect(cell).to_have_text(payload)
    expect(cell.locator("*")).to_have_count(0)


def test_added_task_persists_after_refresh(app):
    """Scenario: Added tasks survive a page refresh"""
    app.add_task("Buy milk")
    app.refresh()
    app.expect_task("Buy milk", "Open")


# ---------------------------------------------------------------------------
# EPIC TL-1: Task Deletion
# ---------------------------------------------------------------------------
def test_delete_button_visible_in_actions_column(app):
    """TL-2 AC1: Each row shows a Delete button in an Actions column"""
    app.seed([("Buy milk", "Open"), ("Pay rent", "Open")])
    expect(app.page.get_by_role("columnheader", name="Actions")).to_be_visible()
    expect(
        app.rows.get_by_role("button", name=re.compile(r"^Delete task:"))
    ).to_have_count(2)
    for row in app.rows.all():
        expect(row.get_by_role("button", name="Delete")).to_be_visible()


@pytest.mark.smoke
def test_delete_removes_only_chosen_task(app):
    """TL-2 AC2 + TL-8 AC3: Deleting removes only that task"""
    app.seed([("Buy milk", "Open"), ("Pay rent", "Open")])
    app.click_delete("Buy milk")
    app.confirm_delete()
    expect(app.row("Buy milk")).to_have_count(0)
    app.expect_task("Pay rent", "Open")


def test_deletion_persists_after_refresh(app):
    """TL-2 AC3: Deleted task does not reappear after refresh"""
    app.seed([("Buy milk", "Open"), ("Pay rent", "Open")])
    app.click_delete("Buy milk")
    app.confirm_delete()
    app.refresh()
    expect(app.row("Buy milk")).to_have_count(0)
    app.expect_task("Pay rent", "Open")


def test_delete_duplicate_names_removes_only_one(app):
    """TL-2 AC4: Duplicate names are handled by id"""
    app.seed([("Call John", "Open"), ("Call John", "Open")])
    app.click_delete("Call John")  # first match
    app.confirm_delete()
    expect(app.row("Call John")).to_have_count(1)
    assert [t["id"] for t in app.stored_tasks()] == ["seed-1"]


def test_confirmation_prompt_names_the_task(app):
    """TL-8 AC1: Confirmation names the task and offers Confirm / Cancel"""
    app.seed([("Buy milk", "Open")])
    app.click_delete("Buy milk")
    expect(app.rows.first).to_contain_text('Delete "Buy milk"?')
    expect(app.page.get_by_role("button", name="Confirm", exact=True)).to_be_visible()
    expect(app.page.get_by_role("button", name="Cancel", exact=True)).to_be_visible()


def test_cancel_keeps_the_task(app):
    """TL-8 AC2: Cancel keeps the task and changes nothing"""
    app.seed([("Buy milk", "Open")])
    app.click_delete("Buy milk")
    app.cancel_delete()
    app.expect_task("Buy milk", "Open")
    assert len(app.stored_tasks()) == 1


def test_escape_cancels_confirmation(app):
    """TL-8 / TL-10: Esc cancels the confirmation"""
    app.seed([("Buy milk", "Open")])
    app.click_delete("Buy milk")
    app.page.keyboard.press("Escape")
    app.expect_task("Buy milk", "Open")
    expect(app.page.get_by_role("button", name="Confirm", exact=True)).to_have_count(0)
    expect(app.delete_button("Buy milk")).to_be_visible()


def test_deleting_last_task_shows_empty_state(app):
    """TL-12 AC1: Deleting the last task shows the empty-state message"""
    app.seed([("Buy milk", "Open")])
    app.click_delete("Buy milk")
    app.confirm_delete()
    expect(app.rows).to_have_count(0)
    expect(app.empty_message).to_be_visible()
    expect(app.empty_message).to_have_text(MSG_NO_TASKS)


def test_adding_after_empty_hides_empty_state(app):
    """TL-12 AC2: Adding a task after emptying hides the empty message"""
    app.seed([("Buy milk", "Open")])
    app.click_delete("Buy milk")
    app.confirm_delete()
    app.add_task("Walk dog")
    expect(app.empty_message).to_be_hidden()
    app.expect_task("Walk dog", "Open")


# ---------------------------------------------------------------------------
# EPIC TL-20: Status Filtering
# ---------------------------------------------------------------------------
def test_status_options_available(app):
    """TL-21 AC1: Status selectable from Open, In Progress, Done"""
    app.seed([("Buy milk", "Open")])
    options = app.row("Buy milk").locator("select option").all_inner_texts()
    assert options == ["Open", "In Progress", "Done"]


def test_status_change_persists(app):
    """TL-21 AC2: Status update persists after refresh"""
    app.seed([("Buy milk", "Open")])
    app.set_status("Buy milk", "Done")
    app.expect_task("Buy milk", "Done")
    app.refresh()
    app.expect_task("Buy milk", "Done")


def test_status_badges_have_distinct_colors(app):
    """TL-21 AC3: Each status has a distinct color"""
    app.seed([("Task A", "Open"), ("Task B", "In Progress"), ("Task C", "Done")])
    color_classes = []
    for name in ("Task A", "Task B", "Task C"):
        classes = app.row(name).locator("select").get_attribute("class").split()
        color_classes.append(
            tuple(
                sorted(
                    c
                    for c in classes
                    if c.startswith(("bg-", "text-")) and c != "text-xs"
                )
            )
        )
    assert len(set(color_classes)) == 3


def test_new_task_defaults_to_open(app):
    """TL-21 AC4: New tasks default to Open"""
    app.add_task("Walk dog")
    app.expect_task("Walk dog", "Open")


def test_invalid_stored_status_is_repaired(app):
    """TL-24a: Missing / unknown statuses are repaired to Open"""
    app.seed_raw(
        json.dumps(
            [
                {"id": "a", "name": "Legacy A"},
                {"id": "b", "name": "Legacy B", "status": "Archived"},
            ]
        )
    )
    app.expect_task("Legacy A", "Open")
    app.expect_task("Legacy B", "Open")


def test_filter_options_and_default(app):
    """TL-25 AC1: Filter options are All/Open/In Progress/Done, default All"""
    options = app.filter.locator("option").all_inner_texts()
    assert options == ["All", "Open", "In Progress", "Done"]
    expect(app.filter).to_have_value("All")


MIXED = [("Buy milk", "Open"), ("Pay rent", "In Progress"), ("Walk dog", "Done")]


@pytest.mark.smoke
def test_filter_shows_only_matching_tasks(app):
    """TL-25 AC2: Selecting Done shows only Done tasks"""
    app.seed(MIXED)
    app.select_filter("Done")
    app.expect_visible_tasks(["Walk dog"])


def test_all_filter_resets_view(app):
    """TL-25 AC3: Selecting All shows every task"""
    app.seed(MIXED)
    app.select_filter("Done")
    app.select_filter("All")
    app.expect_visible_tasks(["Buy milk", "Pay rent", "Walk dog"])


def test_filter_does_not_change_stored_data(app):
    """TL-25 AC4: Filtering is view-only"""
    app.seed(MIXED)
    app.select_filter("Done")
    assert len(app.stored_tasks()) == 3


def test_new_task_hidden_under_non_matching_filter(app):
    """TL-25 AC5: New (Open) task is saved but hidden under the Done filter"""
    app.seed([("Walk dog", "Done")])
    app.select_filter("Done")
    app.add_task("Buy milk")
    app.expect_visible_tasks(["Walk dog"])
    assert len(app.stored_tasks()) == 2
    app.select_filter("Open")
    app.expect_visible_tasks(["Buy milk"])


def test_status_change_under_filter_removes_row(app):
    """TL-25 AC6: Changing status under a filter removes the task from view"""
    app.seed([("Buy milk", "Open"), ("Pay rent", "Open")])
    app.select_filter("Open")
    app.set_status("Buy milk", "Done")
    app.expect_visible_tasks(["Pay rent"])


def test_delete_under_filter_keeps_filter(app):
    """TL-25 AC7: Deleting under a filter keeps the filter applied"""
    app.seed([("Buy milk", "Open"), ("Pay rent", "Open"), ("Walk dog", "Done")])
    app.select_filter("Open")
    app.click_delete("Buy milk")
    app.confirm_delete()
    app.expect_visible_tasks(["Pay rent"])
    expect(app.filter).to_have_value("Open")
    assert len(app.stored_tasks()) == 2


def test_filter_with_no_matches_shows_filter_message(app):
    """TL-31 AC1: Filter with no matches shows the filter-specific message"""
    app.seed([("Buy milk", "Open")])
    app.select_filter("In Progress")
    expect(app.rows).to_have_count(0)
    expect(app.empty_message).to_have_text(MSG_NO_MATCH)


@pytest.mark.parametrize("filter_value", ["All", "Open", "In Progress", "Done"])
def test_no_tasks_shows_generic_empty_message(app, filter_value):
    """TL-31 AC2: With no tasks at all, any filter shows the generic message"""
    app.select_filter(filter_value)
    expect(app.empty_message).to_have_text(MSG_NO_TASKS)


def test_filter_persists_after_refresh(app):
    """TL-35 AC1: Selected filter is remembered after reload"""
    app.seed([("Buy milk", "Open"), ("Walk dog", "Done")])
    app.select_filter("Done")
    app.refresh()
    expect(app.filter).to_have_value("Done")
    app.expect_visible_tasks(["Walk dog"])


def test_invalid_stored_filter_falls_back_to_all(app):
    """TL-35 AC2: Invalid stored filter defaults to All"""
    app.seed([("Buy milk", "Open")], filter_value="Bogus")
    expect(app.filter).to_have_value("All")
    app.expect_visible_tasks(["Buy milk"])


def test_app_works_when_local_storage_is_blocked(context):
    """TL-35 AC2 / Definition of Done: blocked localStorage still works"""
    page = context.new_page()
    page.add_init_script(
        """Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('blocked', 'SecurityError'); }
        });"""
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(APP_URL)

    tl = TaskLite(page)
    expect(tl.filter).to_have_value("All")
    tl.add_task("Buy milk")
    tl.expect_task("Buy milk", "Open")
    assert errors == []


# ---------------------------------------------------------------------------
# New: persistence warning banner when saving fails
# ---------------------------------------------------------------------------
def test_persistence_warning_banner_shows_when_setitem_throws_on_add(app):
    """New: If localStorage.setItem throws during add, show banner; task still appears."""
    break_local_storage_set_item(app.page, "storage broken")
    app.add_task("Banner task")
    app.expect_task("Banner task", "Open")

    # Banner should appear and remain visible
    app.expect_persistence_banner_visible()

    # Keep assertions resilient if copy changes; ensure it signals persistence.
    banner_text = app.persistence_banner.first.inner_text().strip().lower()
    assert any(k in banner_text for k in ("save", "persist", "storage", "local"))


def test_persistence_warning_banner_is_single_and_persists_while_broken(app):
    """New: Banner remains single and visible across multiple actions while broken."""
    break_local_storage_set_item(app.page, "storage broken")

    # Multiple actions that attempt to save.
    app.add_task("Task 1")
    app.add_task("Task 2")
    app.set_status("Task 1", "Done")

    app.expect_persistence_banner_visible()

    # Ensure banner doesn't duplicate.
    # Some DOMs may render multiple alert nodes; require exactly 1 matching our selectors.
    # If multiple selectors match the same node, `.count()` is still 1; good.
    expect(app.persistence_banner).to_have_count(1, timeout=5000)

    # And tasks are still in UI.
    app.expect_task("Task 1", "Done")
    app.expect_task("Task 2", "Open")


def test_persistence_warning_banner_clears_when_saving_succeeds_again(app):
    """New: Banner clears when saving succeeds again (restore setItem and trigger save)."""
    break_local_storage_set_item(app.page, "storage broken")
    app.add_task("Will recover")
    app.expect_persistence_banner_visible()

    restore_local_storage_set_item(app.page)

    # Trigger a save (status change should save tasks).
    app.set_status("Will recover", "In Progress")
    app.expect_task("Will recover", "In Progress")

    # Banner should clear after successful persistence.
    app.expect_persistence_banner_hidden()


# ---------------------------------------------------------------------------
# New: multi-tab sync via storage events
# ---------------------------------------------------------------------------
def test_multi_tab_sync_add_and_filter_and_delete_confirm_exits(context):
    """
    New: Multi-tab sync:
    - Open two pages in same context.
    - Add task in tab A and expect it appears in tab B without refresh.
    - Change filter in tab A and expect select value updates in tab B.
    - Ensure confirm delete UI in tab B exits when storage updates from tab A.
    """
    page_a = context.new_page()
    page_b = context.new_page()

    # Start from a clean store (use A to clear then reload both).
    page_a.goto(APP_URL)
    page_a.evaluate("localStorage.clear()")
    page_a.reload()
    page_b.goto(APP_URL)
    page_b.reload()

    a = TaskLite(page_a)
    b = TaskLite(page_b)

    # Add in A, appear in B without refresh.
    a.add_task("Synced task")
    a.expect_task("Synced task", "Open")
    expect(b.row("Synced task")).to_have_count(1, timeout=5000)
    expect(b.row("Synced task").locator("select")).to_have_value("Open", timeout=5000)

    # Filter change in A should sync to B.
    a.select_filter("Done")
    expect(a.filter).to_have_value("Done")
    expect(b.filter).to_have_value("Done", timeout=5000)
    # Under Done filter, the Open task should not be visible in either.
    expect(a.rows).to_have_count(0, timeout=5000)
    expect(b.rows).to_have_count(0, timeout=5000)

    # Reset filter in A; should sync and show task again in B.
    a.select_filter("All")
    expect(b.filter).to_have_value("All", timeout=5000)
    expect(b.row("Synced task")).to_have_count(1, timeout=5000)

    # Open delete confirmation in B, then delete from A; B confirmation should exit.
    b.click_delete("Synced task")
    expect(page_b.get_by_role("button", name="Confirm", exact=True)).to_be_visible(
        timeout=5000
    )

    a.click_delete("Synced task")
    a.confirm_delete()
    expect(a.row("Synced task")).to_have_count(0, timeout=5000)

    # B should update without refresh: task removed and confirmation dismissed.
    expect(b.row("Synced task")).to_have_count(0, timeout=5000)
    expect(page_b.get_by_role("button", name="Confirm", exact=True)).to_have_count(
        0, timeout=5000
    )
    expect(page_b.get_by_role("button", name="Cancel", exact=True)).to_have_count(
        0, timeout=5000
    )
