import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

const openSettings = async (page: Page) => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
};

const types = (page: Page) => page.getByRole('region', { name: 'Card types' });
const sheet = (page: Page) => page.getByRole('dialog');

async function addType(page: Page, name: string, worksLike: string, repeat?: string) {
  await types(page).getByRole('button', { name: '+ Add a card type' }).click();
  await sheet(page).getByRole('textbox', { name: 'Name' }).fill(name);
  await sheet(page).getByRole('combobox', { name: 'Works like' }).selectOption(worksLike);
  if (repeat) {
    await sheet(page).getByRole('combobox', { name: 'New cards repeat' }).selectOption(repeat);
  }
  await sheet(page).getByRole('radio', { name: 'Seafoam' }).check();
  return sheet(page).getByRole('button', { name: 'Add type' });
}

test('add a card type that repeats weekly; a new card of that type starts weekly (part 7.3b)', async ({
  page,
}, testInfo) => {
  await openSettings(page);
  const add = await addType(page, 'Chores', 'Recurring', 'Every week');
  await captureScreen(page, testInfo, 'settings-new-type', false);
  await add.click();
  await expect(sheet(page)).toBeHidden();
  const row = types(page).getByRole('button', { name: /^Chores/ });
  await expect(row).toContainText('Works like Recurring · new cards: Every week');
  await types(page).scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'settings-card-types');

  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Chores' }).click();
  await expect(page.getByRole('combobox', { name: 'Repeats' })).toHaveValue('weekly');
  await expect(page.getByText(/Weekly on Thu, starting Thu, Dec 3/)).toBeVisible();
});

test('a new color for Daily shows on its cards; a tab color reaches the tab dividers', async ({
  page,
}) => {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Stretch');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Stretch”')).toBeVisible();

  await openSettings(page);
  await types(page)
    .getByRole('button', { name: /^Daily/ })
    .click();
  await sheet(page).getByRole('radio', { name: 'Peach' }).check();
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await page
    .getByRole('region', { name: 'Tab colors' })
    .getByRole('button', { name: /^Days of the week/ })
    .click();
  await sheet(page).getByRole('radio', { name: 'Mint' }).check();
  await sheet(page).getByRole('button', { name: 'Done' }).click();

  await page.getByRole('link', { name: 'Today' }).click();
  const card = page
    .getByRole('list', { name: 'Today’s cards' })
    .getByRole('article', { name: 'Stretch' });
  // Peach #fbd8bf.
  await expect(card).toHaveCSS('background-color', 'rgb(251, 216, 191)');
  const mint = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--tab-day-paper').trim(),
  );
  expect(mint.toLowerCase()).toBe('#d6eed3');
});

test('delete a card type: its cards move to the built-in type, and Undo brings it back', async ({
  page,
}, testInfo) => {
  await openSettings(page);
  await (await addType(page, 'Errands', 'One-time')).click();

  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Errands' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Post office');
  await page.getByLabel('Date').fill('2026-12-05');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Post office”')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();

  await openSettings(page);
  await types(page)
    .getByRole('button', { name: /^Errands/ })
    .click();
  await sheet(page).getByRole('button', { name: 'Delete this type…' }).click();
  await expect(sheet(page)).toContainText('1 card is Errands. Move it to:');
  await captureScreen(page, testInfo, 'settings-delete-type', false);
  await sheet(page).getByRole('button', { name: 'Delete and move 1 card' }).click();
  await expect(page.getByText('Deleted “Errands”. Moved 1 card to One-time.')).toBeVisible();
  await expect(types(page).getByRole('button', { name: /^Errands/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(types(page).getByRole('button', { name: /^Errands/ })).toBeVisible();
});
