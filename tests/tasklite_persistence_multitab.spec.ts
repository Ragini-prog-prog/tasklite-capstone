import { test, expect, Page, BrowserContext } from '@playwright/test';
import path from 'path';

// This repo is a static app; by default we run against the local file.
// You can override with APP_URL=http://localhost:3000 (recommended for multi-tab).
const APP_URL = process.env.APP_URL || `file://${path.resolve(__dirname, '..', 'index.html')}`;

const TASKS_KEY = 'tasklite.tasks';
const FILTER_KEY = 'tasklite.filter';

async function openClean(page: Page) {
  await page.goto(APP_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
}

async function addTask(page: Page, name: string) {
  await page.locator('#task-input').fill(name);
  await page.locator('#add-button').click();
}

function rowByExactName(page: Page, name: string) {
  // Task name is in first cell; match exact cell text.
  return page
    .locator('#task-body tr')
    .filter({ has: page.locator('td:first-child', { hasText: new RegExp(`^${escapeRegExp(name)}$`) }) });
}

async function expectTaskVisible(page: Page, name: string, status: string) {
  const row = rowByExactName(page, name);
  await expect(row).toHaveCount(1);
  await expect(row.locator('select')).toHaveValue(status);
}

async function setFilter(page: Page, value: string) {
  await page.locator('#status-filter').selectOption(value);
}

async function clickDelete(page: Page, name: string) {
  await page.getByRole('button', { name: `Delete task: ${name}` }).first().click();
}

async function confirmDelete(page: Page) {
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
}

async function patchLocalStorageToFailWrites(page: Page) {
  await page.addInitScript(() => {
    const originalSetItem = window.localStorage.setItem.bind(window.localStorage);
    // @ts-ignore
    window.__tasklite_originalSetItem = originalSetItem;
    window.localStorage.setItem = () => {
      throw new DOMException('blocked', 'QuotaExceededError');
    };
  });
}

async function restoreLocalStorageWrites(page: Page) {
  await page.evaluate(() => {
    // @ts-ignore
    const original = window.__tasklite_originalSetItem;
    if (original) {
      window.localStorage.setItem = original;
    }
  });
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test.describe('EPMCDMETST-83634: persistence warning + multi-tab sync', () => {
  test('shows persistence warning when localStorage writes fail; app continues in-memory', async ({ page }) => {
    await patchLocalStorageToFailWrites(page);
    await openClean(page);

    await addTask(page, 'Buy milk');
    await expectTaskVisible(page, 'Buy milk', 'Open');

    const banner = page.locator('#persistence-warning');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Changes may not be saved');

    // Verify it is not persisted
    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), TASKS_KEY);
    expect(stored).toEqual([]);
  });

  test('hides persistence warning after storage recovers and a subsequent save succeeds', async ({ page }) => {
    await patchLocalStorageToFailWrites(page);
    await openClean(page);

    await addTask(page, 'Temp task');
    const banner = page.locator('#persistence-warning');
    await expect(banner).toBeVisible();

    // Restore storage writes and cause a save.
    await restoreLocalStorageWrites(page);
    await addTask(page, 'Persisted task');

    await expect(banner).toBeHidden();

    const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '[]'), TASKS_KEY);
    expect(stored.map((t: any) => t.name)).toContain('Persisted task');
  });

  test('multi-tab: tasks sync across tabs via storage event', async ({ context, page }) => {
    await openClean(page);

    const page2 = await context.newPage();
    await openClean(page2);

    await addTask(page, 'Cross-tab task');

    // page2 should receive the storage event and render.
    await expect(rowByExactName(page2, 'Cross-tab task')).toHaveCount(1);
  });

  test('multi-tab: filter sync across tabs via storage event', async ({ context, page }) => {
    await openClean(page);

    // Seed tasks in tab 1
    await addTask(page, 'Open one');
    await addTask(page, 'Done one');
    await page.locator('#task-body tr').filter({ hasText: 'Done one' }).locator('select').selectOption('Done');

    const page2 = await context.newPage();
    await openClean(page2);

    // tab2 should start with All
    await expect(page2.locator('#status-filter')).toHaveValue('All');

    await setFilter(page, 'Done');

    // tab2 should sync the selected filter and show only Done tasks
    await expect(page2.locator('#status-filter')).toHaveValue('Done');
    await expectTaskVisible(page2, 'Done one', 'Done');
    await expect(rowByExactName(page2, 'Open one')).toHaveCount(0);
  });

  test('multi-tab: pending delete confirmation closes if deletion happens in another tab', async ({ context, page }) => {
    await openClean(page);

    await addTask(page, 'Delete me');
    const page2 = await context.newPage();
    await openClean(page2);

    // Open confirm UI in tab 1
    await clickDelete(page, 'Delete me');
    await expect(page.locator('#task-body tr').first()).toContainText('Delete "Delete me"?');

    // Delete in tab 2
    await clickDelete(page2, 'Delete me');
    await confirmDelete(page2);

    // Tab 1 should update: row removed and no confirm buttons remain
    await expect(rowByExactName(page, 'Delete me')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
  });
});
