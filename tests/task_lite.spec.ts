import { test, expect, Page, BrowserContext } from '@playwright/test';

const APP_URL = process.env.APP_URL;

async function gotoApp(page: Page) {
  // Prefer Playwright config baseURL; allow override via APP_URL for CI.
  await page.goto(APP_URL ?? '/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'TaskLite' })).toBeVisible();
}

async function waitForTaskVisible(page: Page, name: string) {
  // Storage-event-driven updates are async; poll until rendered.
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

async function waitForFilterValue(page: Page, value: string) {
  const ui = locators(page);
  await expect(ui.filter).toHaveValue(value);
}

function locators(page: Page) {
  return {
    input: page.getByPlaceholder('What needs to be done?'),
    addBtn: page.getByRole('button', { name: 'Add Task' }),
    filter: page.getByLabel('Filter'),
    warning: page.locator('#persistence-warning'),
  };
}

async function addTask(page: Page, name: string) {
  const ui = locators(page);
  await ui.input.fill(name);
  await ui.addBtn.click();
  await waitForTaskVisible(page, name);
}

async function setLocalStorageSetItemToFail(page: Page) {
  // Make localStorage.setItem throw to simulate QuotaExceeded/Safari private mode policies/etc.
  await page.addInitScript(() => {
    const orig = window.localStorage.setItem.bind(window.localStorage);
    (window as any).__tasklite_origSetItem = orig;

    window.localStorage.setItem = function () {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    } as any;
  });
}

async function restoreLocalStorageSetItem(page: Page) {
  await page.evaluate(() => {
    const orig = (window as any).__tasklite_origSetItem;
    if (orig) {
      window.localStorage.setItem = orig;
    }
  });
}

test.describe('EPMCDMETST-83634 – persistence warning banner + multi-tab sync', () => {
  test('shows persistence warning when localStorage write fails and remains usable in-session', async ({ page }) => {
    // Must register init script BEFORE navigation so it applies to app boot.
    await setLocalStorageSetItemToFail(page);
    await gotoApp(page);

    await addTask(page, 'Offline Task');

    const ui = locators(page);
    await expect(ui.warning).toBeVisible();
    await expect(ui.warning).toContainText('Changes may not be saved');

    // App remains usable: can add another task even though persistence is failing.
    await addTask(page, 'Another Task');
    await waitForTaskVisible(page, 'Another Task');
  });

  test('clears persistence warning after storage recovers on subsequent save', async ({ page }) => {
    // Must register init script BEFORE navigation so it applies to app boot.
    await setLocalStorageSetItemToFail(page);
    await gotoApp(page);

    await addTask(page, 'Will Warn');

    const ui = locators(page);
    await expect(ui.warning).toBeVisible();

    // Restore persistence and trigger a new save.
    await restoreLocalStorageSetItem(page);
    await addTask(page, 'Recovery Save');

    await expect(ui.warning).toBeHidden();
  });

  test('syncs tasks across tabs via storage events', async ({ browser }) => {
    const context = await browser.newContext();
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await gotoApp(pageA);
    await gotoApp(pageB);

    await addTask(pageA, 'MultiTab Task');

    // Page B should receive the update via storage event (async render).
    await waitForTaskVisible(pageB, 'MultiTab Task');

    await context.close();
  });

  test('syncs filter across tabs via storage events', async ({ browser }) => {
    const context = await browser.newContext();
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await gotoApp(pageA);
    await gotoApp(pageB);

    // Seed tasks in A: one Done, one Open.
    await addTask(pageA, 'Done Task');
    await pageA
      .getByLabel('Status for task: Done Task')
      .selectOption('Done');

    await addTask(pageA, 'Open Task');
    await pageA
      .getByLabel('Status for task: Open Task')
      .selectOption('Open');

    // Change filter in A and expect B to update.
    const uiA = locators(pageA);
    await uiA.filter.selectOption('Done');

    await waitForFilterValue(pageB, 'Done');

    // And B should only show the Done task.
    await expect(pageB.getByText('Done Task', { exact: true })).toBeVisible();
    await expect(pageB.getByText('Open Task', { exact: true })).toBeHidden();

    await context.close();
  });

  test('resets confirm-delete UI when task is deleted in another tab', async ({ browser }) => {
    const context: BrowserContext = await browser.newContext();
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await gotoApp(pageA);
    await gotoApp(pageB);

    await addTask(pageA, 'Delete Me');
    await waitForTaskVisible(pageB, 'Delete Me');

    // In page B, start delete confirmation.
    await pageB.getByRole('button', { name: 'Delete task: Delete Me' }).click();
    await expect(pageB.getByText('Delete "Delete Me"?', { exact: true })).toBeVisible();

    // In page A, delete the task.
    await pageA.getByRole('button', { name: 'Delete task: Delete Me' }).click();
    await pageA.getByRole('button', { name: 'Confirm' }).click();

    // Page B should update: task disappears and confirm UI should also disappear.
    await expect(pageB.getByText('Delete Me', { exact: true })).toBeHidden();
    await expect(pageB.getByText('Delete "Delete Me"?', { exact: true })).toBeHidden();

    // And B should show empty state.
    await expect(pageB.locator('#empty-message')).toHaveText('No tasks yet. Add one above!');

    await context.close();
  });
});
