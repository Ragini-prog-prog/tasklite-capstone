import { test, expect, Page, BrowserContext } from '@playwright/test';

const APP_URL = process.env.APP_URL || 'http://localhost:3000';

async function gotoApp(page: Page) {
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'TaskLite' })).toBeVisible();
}

function locators(page: Page) {
  return {
    input: page.getByPlaceholder('Add a new task'),
    addBtn: page.getByRole('button', { name: 'Add' }),
    filter: page.getByLabel('Filter tasks'),
    warning: page.locator('#persistence-warning'),
  };
}

async function addTask(page: Page, name: string) {
  const ui = locators(page);
  await ui.input.fill(name);
  await ui.addBtn.click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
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
    await setLocalStorageSetItemToFail(page);
    await gotoApp(page);

    await addTask(page, 'Offline Task');

    const ui = locators(page);
    await expect(ui.warning).toBeVisible();
    await expect(ui.warning).toContainText('Data may not persist');

    // App remains usable: can add another task even though persistence is failing.
    await addTask(page, 'Another Task');
    await expect(page.getByText('Another Task', { exact: true })).toBeVisible();
  });

  test('clears persistence warning after storage recovers on subsequent save', async ({ page }) => {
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

    // Page B should receive the update via storage event.
    await expect(pageB.getByText('MultiTab Task', { exact: true })).toBeVisible();

    await context.close();
  });

  test('syncs filter across tabs via storage events', async ({ browser }) => {
    const context = await browser.newContext();
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await gotoApp(pageA);
    await gotoApp(pageB);

    // Ensure we have at least one active and one completed task.
    await addTask(pageA, 'To Complete');
    await pageA.getByRole('checkbox', { name: 'Toggle status for To Complete' }).check();

    // Change filter in A and expect B to update.
    const uiA = locators(pageA);
    await uiA.filter.selectOption('Completed');

    const uiB = locators(pageB);
    await expect(uiB.filter).toHaveValue('Completed');

    await context.close();
  });

  test('resets confirm-delete UI when task is deleted in another tab', async ({ browser }) => {
    const context: BrowserContext = await browser.newContext();
    const pageA = await context.newPage();
    const pageB = await context.newPage();

    await gotoApp(pageA);
    await gotoApp(pageB);

    await addTask(pageA, 'Delete Me');
    await expect(pageB.getByText('Delete Me', { exact: true })).toBeVisible();

    // In page B, start delete confirmation.
    await pageB.getByRole('button', { name: 'Delete Delete Me' }).click();
    await expect(pageB.getByText('Confirm delete?', { exact: true })).toBeVisible();

    // In page A, delete the task.
    await pageA.getByRole('button', { name: 'Delete Delete Me' }).click();
    await pageA.getByRole('button', { name: 'Yes' }).click();

    // Page B should update: task disappears and confirm UI should also disappear.
    await expect(pageB.getByText('Delete Me', { exact: true })).toBeHidden();
    await expect(pageB.getByText('Confirm delete?', { exact: true })).toBeHidden();

    await context.close();
  });
});
