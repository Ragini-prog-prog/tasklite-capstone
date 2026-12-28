import { test, expect, Page } from '@playwright/test';

// These tests validate Epic EPMCDMETST-83634:
// - Persistence warning banner when localStorage writes fail
// - Multi-tab synchronization via the storage event
//
// Notes:
// - Multi-tab tests MUST use the same browser context.
// - The app is a static HTML file; default baseURL points to http://localhost:3000.
//   Serve the repo root: `npx http-server . -p 3000 -c-1`

const TASK_INPUT_PLACEHOLDER = 'What needs to be done?';
const MSG_NO_TASKS = 'No tasks yet. Add one above!';

function persistenceBanner(page: Page) {
  return page.locator('#persistence-warning');
}

async function addTask(page: Page, name: string) {
  await page.getByPlaceholder(TASK_INPUT_PLACEHOLDER).fill(name);
  await page.getByRole('button', { name: 'Add Task' }).click();
}

async function seedTasks(page: Page, tasks: Array<{ id: string; name: string; status: string }>) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
    'tasklite.tasks',
    JSON.stringify(tasks),
  ]);
  await page.reload();
}

async function waitForOtherTabToSeeTask(page: Page, name: string) {
  // Wait for storage-event-driven render
  await expect(
    page
      .locator('#task-body tr')
      .filter({ has: page.locator('td:first-child', { hasText: name }) })
      .first(),
  ).toBeVisible();
}

test.describe('EPMCDMETST-83634 - Persistence warning + multi-tab sync', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('shows persistence warning when localStorage writes fail after adding a task', async ({ page }) => {
    // Make setItem fail for the app (simulate storage quota / blocked writes)
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__origSetItem = window.localStorage.setItem.bind(window.localStorage);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window.localStorage as any).setItem = () => {
        throw new Error('Simulated localStorage write failure');
      };
    });

    await page.goto('/');

    await addTask(page, 'Buy milk');

    await expect(persistenceBanner(page)).toBeVisible();
    await expect(persistenceBanner(page)).toContainText('Changes may not be saved');

    await expect(page.getByRole('cell', { name: 'Buy milk', exact: true })).toBeVisible();
    await expect(page.locator('select[aria-label="Status for task: Buy milk"]')).toHaveValue('Open');
  });

  test('clears persistence warning after persistence recovers and a subsequent successful save', async ({ page }) => {
    // Break writes
    await page.addInitScript(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__origSetItem = window.localStorage.setItem.bind(window.localStorage);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window.localStorage as any).setItem = () => {
        throw new Error('Simulated localStorage write failure');
      };
    });
    await page.goto('/');

    await addTask(page, 'Buy milk');
    await expect(persistenceBanner(page)).toBeVisible();

    // Restore writes
    await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const w = window as any;
      if (w.__origSetItem) window.localStorage.setItem = w.__origSetItem;
    });

    // Next save should clear the banner
    await addTask(page, 'Pay rent');

    await expect(persistenceBanner(page)).toBeHidden();

    // Confirm persistence is actually working again
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('tasklite.tasks') || '[]'));
    expect(stored.some((t: any) => t.name === 'Pay rent')).toBeTruthy();
  });

  test('multi-tab: adding a task in Tab A updates Tab B', async ({ context, page }) => {
    const tabA = page;
    const tabB = await context.new_page();

    await tabA.goto('/');
    await tabB.goto('/');

    await tabA.evaluate(() => localStorage.clear());
    await tabA.reload();
    await tabB.reload();

    await seedTasks(tabA, [{ id: 'seed-0', name: 'Buy milk', status: 'Open' }]);

    // Tab B should pick up the seeded data after reload
    await waitForOtherTabToSeeTask(tabB, 'Buy milk');

    await addTask(tabA, 'Pay rent');

    await waitForOtherTabToSeeTask(tabB, 'Pay rent');
    await expect(tabB.locator('select[aria-label="Status for task: Pay rent"]')).toHaveValue('Open');
  });

  test('multi-tab: changing filter in Tab A updates Tab B', async ({ context, page }) => {
    const tabA = page;
    const tabB = await context.new_page();

    await tabA.goto('/');
    await tabB.goto('/');

    await tabA.evaluate(() => localStorage.clear());
    await tabA.reload();
    await tabB.reload();

    await seedTasks(tabA, [
      { id: 'seed-0', name: 'Buy milk', status: 'Open' },
      { id: 'seed-1', name: 'Walk dog', status: 'Done' },
    ]);

    await tabB.reload();

    // Apply filter in A
    await tabA.locator('#status-filter').selectOption('Done');

    // B should update filter and view via storage event
    await expect(tabB.locator('#status-filter')).toHaveValue('Done');
    await expect(tabB.getByRole('cell', { name: 'Walk dog', exact: true })).toBeVisible();
    await expect(tabB.getByRole('cell', { name: 'Buy milk', exact: true })).toHaveCount(0);
  });

  test('multi-tab: deleting a task in Tab A updates Tab B', async ({ context, page }) => {
    const tabA = page;
    const tabB = await context.new_page();

    await tabA.goto('/');
    await tabB.goto('/');

    await tabA.evaluate(() => localStorage.clear());
    await tabA.reload();
    await tabB.reload();

    await seedTasks(tabA, [
      { id: 'seed-0', name: 'Buy milk', status: 'Open' },
      { id: 'seed-1', name: 'Pay rent', status: 'Open' },
    ]);

    await tabB.reload();

    // Ensure both visible in B
    await waitForOtherTabToSeeTask(tabB, 'Buy milk');
    await waitForOtherTabToSeeTask(tabB, 'Pay rent');

    // Delete in A
    await tabA.getByRole('button', { name: 'Delete task: Buy milk' }).click();
    await tabA.getByRole('button', { name: 'Confirm', exact: true }).click();

    // B should update
    await expect(tabB.getByRole('cell', { name: 'Buy milk', exact: true })).toHaveCount(0);
    await expect(tabB.getByRole('cell', { name: 'Pay rent', exact: true })).toBeVisible();
  });

  test('multi-tab: if Tab B is showing delete confirmation, and Tab A deletes that task, Tab B closes the confirm UI', async ({ context, page }) => {
    const tabA = page;
    const tabB = await context.new_page();

    await tabA.goto('/');
    await tabB.goto('/');

    await tabA.evaluate(() => localStorage.clear());
    await tabA.reload();
    await tabB.reload();

    await seedTasks(tabA, [{ id: 'seed-0', name: 'Buy milk', status: 'Open' }]);
    await tabB.reload();

    await waitForOtherTabToSeeTask(tabB, 'Buy milk');

    // Open confirm UI in B
    await tabB.getByRole('button', { name: 'Delete task: Buy milk' }).click();
    await expect(tabB.locator('#task-body')).toContainText('Delete "Buy milk"?');
    await expect(tabB.getByRole('button', { name: 'Confirm', exact: true })).toBeVisible();

    // Delete in A
    await tabA.getByRole('button', { name: 'Delete task: Buy milk' }).click();
    await tabA.getByRole('button', { name: 'Confirm', exact: true }).click();

    // Confirm UI should be gone and empty state should show
    await expect(tabB.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
    await expect(tabB.getByRole('button', { name: 'Cancel', exact: true })).toHaveCount(0);
    await expect(tabB.getByRole('cell', { name: 'Buy milk', exact: true })).toHaveCount(0);
    await expect(tabB.locator('#empty-message')).toHaveText(MSG_NO_TASKS);
  });
});
