import { expect, test, type Page } from '@playwright/test';
import { carryFrom } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Part 8.3 (D-164): "Create cards" for a zone, the review, and File. Saturday 10 p.m., the
// wish list's example of when Next week matters.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-05T22:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

const tasks = (page: Page) => page.getByRole('group', { name: 'Tasks' });
const section = (page: Page, name: string) => page.getByRole('region', { name });
const tile = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`^“${title}”.*choose a folder$`) });
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function kitchenZone(page: Page) {
  await page.goto('/#/zone/new');
  await page.getByRole('textbox', { name: 'Name' }).fill('Kitchen');
  await expect(page).toHaveURL(/#\/zone\/(?!new)/);
  await page.keyboard.press('Enter');
  for (const task of ['Wipe counters', 'Mop the floor', 'Sweep the porch', 'Clean the fridge']) {
    await page.keyboard.type(task);
    await page.keyboard.press('Enter');
  }
  for (const [task, often] of [
    ['Wipe counters', 'Daily'],
    ['Clean the fridge', 'Monthly'],
  ] as const) {
    await tasks(page)
      .getByRole('radiogroup', { name: `How often: “${task}”` })
      .getByRole('radio', { name: often })
      .click();
  }
  await page.getByRole('button', { name: 'Color: No color' }).click();
  await page.getByRole('radio', { name: 'Seafoam' }).check();
}

test('create a zone’s cards, review where they go, and file them', async ({ page }, testInfo) => {
  await kitchenZone(page);
  await page.getByRole('button', { name: 'Create 4 cards' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'New cards for Kitchen' }),
  ).toBeVisible();
  await expect(section(page, 'Today').getByText('Every day, starting today.')).toBeVisible();
  await expect(
    section(page, 'This week').getByText('Every Saturday, starting today.'),
  ).toBeVisible();
  await expect(
    section(page, 'This month').getByText('On the last day of each month, starting Thu, Dec 31.'),
  ).toBeVisible();
  expect(await sideways(page)).toBe(0);
  await captureScreen(page, testInfo, 'zone-review');

  // Late on a Saturday: start the daily card tomorrow and the weekly ones next week.
  await section(page, 'Today').getByRole('button', { name: 'Tomorrow' }).click();
  await section(page, 'This week').getByRole('button', { name: 'Next week' }).click();
  await expect(
    section(page, 'Next week').getByText('Every Saturday, starting Sat, Dec 12.'),
  ).toBeVisible();

  // Tap a card and pick a folder; hold another and drag it to one.
  await tile(page, 'Clean the fridge').click();
  await page.getByRole('dialog').getByRole('button', { name: 'File in Monday' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const porch = tile(page, 'Sweep the porch');
  // Clear of the File bar along the bottom.
  await porch.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
  });
  const { drop } = await carryFrom(page, porch, 'Wednesday');
  await drop();
  const chosen = section(page, 'In folders you chose');
  await expect(chosen.getByText('→ Wednesday')).toBeVisible();
  await expect(chosen.getByText('→ Monday')).toBeVisible();
  await captureScreen(page, testInfo, 'zone-review-chosen');

  await page.getByRole('button', { name: 'File 4 cards' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zone' })).toBeVisible();
  await expect(
    page.getByRole('status').filter({ hasText: 'Filed 4 cards for “Kitchen”' }),
  ).toBeVisible();
  await expect(tasks(page).getByRole('link', { name: /^Open the card/ })).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Create cards' })).toBeDisabled();
  await expect(page.getByText('Every task has a card.')).toBeVisible();

  // The card list finds them by zone; the zone shows under the type.
  await page.goto('/#/cards/all');
  await page.getByRole('button', { name: /^Zone/ }).click();
  await page.getByRole('dialog', { name: 'Zone' }).getByLabel('Kitchen').click();
  const done = page.getByRole('dialog', { name: 'Zone' }).getByRole('button', { name: 'Done' });
  if (await done.isVisible()) await done.click();
  await expect(page.getByRole('status').filter({ hasText: /^4 cards$/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Sweep the porch/ })).toContainText('Wed');

  // Nothing new on Today: the daily card starts tomorrow.
  await page.goto('/#/');
  await expect(page.getByRole('article').filter({ hasText: 'Wipe counters' })).toHaveCount(0);
});

test('leaving the review makes no cards, and Undo takes filed ones away', async ({ page }) => {
  await kitchenZone(page);
  await page.getByRole('button', { name: 'Create 4 cards' }).click();
  await page.getByRole('link', { name: 'Kitchen' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zone' })).toBeVisible();
  await expect(tasks(page).getByRole('img', { name: 'No card yet' })).toHaveCount(4);

  await page.getByRole('button', { name: 'Create 4 cards' }).click();
  await page.getByRole('button', { name: 'File 4 cards' }).click();
  // Filed as they were: the daily card and this week's are on Today (Saturday).
  const toast = page.getByRole('status').filter({ hasText: 'Filed 4 cards' });
  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(tasks(page).getByRole('img', { name: 'No card yet' })).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Create 4 cards' })).toBeEnabled();
});

test('filed as shown, the daily card and this week’s cards are on Today with their zone', async ({
  page,
}) => {
  await kitchenZone(page);
  await page.getByRole('button', { name: 'Create 4 cards' }).click();
  await page.getByRole('button', { name: 'File 4 cards' }).click();
  await expect(page.getByText('Every task has a card.')).toBeVisible();
  await page.goto('/#/');
  for (const title of ['Wipe counters', 'Mop the floor', 'Sweep the porch']) {
    const card = page.getByRole('article').filter({ hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByText('Kitchen')).toBeVisible();
  }
});
