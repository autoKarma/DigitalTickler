import { expect, test, type Page } from '@playwright/test';
import { carryTo } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Day one is Thursday 3 December 2026. The clock is moved forward to test new days.
const THURSDAY = '2026-12-03T10:00:00';

type CardType = 'Daily' | 'One-time' | 'Recurring';

/** Writes a card with the editor; one-time cards are dated today, recurring weekly on Thu. */
async function addCard(page: Page, type: CardType, title: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: type }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  if (type === 'One-time') await page.getByLabel('Date').fill('2026-12-03');
  if (type === 'Recurring') {
    await page.getByRole('combobox', { name: 'Repeats' }).selectOption({ label: 'Weekly on Thu' });
  }
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });
const onTable = (page: Page, title: string) => table(page).getByRole('article', { name: title });
const banner = (page: Page) => page.getByRole('region', { name: 'Catch up' });

/** Opens the app again on a later day. */
async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

test('🎯 create → file → complete/skip → next day → catch-up', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);

  // Day one: three cards, one done, one skipped, one left undone.
  await addCard(page, 'Daily', 'Make the bed');
  await addCard(page, 'Daily', 'Stretch');
  await addCard(page, 'One-time', 'Call mom');
  await expect(banner(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed”')).toBeVisible();
  await page.getByRole('button', { name: 'Skip: Stretch' }).click();
  await expect(page.getByText('Skipped “Stretch”')).toBeVisible();
  await expect(onTable(page, 'Call mom')).toBeVisible();

  // Saturday: Friday went by unmarked, and Call mom is overdue.
  await openOn(page, '2026-12-05T08:00:00');
  await expect(page.getByText('Saturday, December 5')).toBeVisible();
  await expect(banner(page)).toContainText('3 cards from past days aren’t marked.');
  // The overdue card is still on Today, tagged with its day.
  await expect(onTable(page, 'Call mom').getByText('Due Thu, Dec 3')).toBeVisible();
  await expect(onTable(page, 'Make the bed')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-catch-up-banner');

  await banner(page).getByRole('link', { name: 'Catch up' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Catch up' })).toBeVisible();
  const friday = page.getByRole('region', { name: 'Yesterday · Friday, December 4' });
  const thursday = page.getByRole('region', { name: 'Thursday, December 3' });
  await expect(friday.getByRole('article')).toHaveCount(2);
  // Thursday: the two daily cards were answered on the day; only Call mom is missing.
  await expect(thursday.getByRole('article')).toHaveCount(1);
  await expect(thursday.getByText('Also on Today')).toBeVisible();
  // A different table color says these are past days.
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(228, 233, 239)');
  await captureScreen(page, testInfo, 'catch-up');

  // The same taps as on Today: left half done, right half skip.
  await friday.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByText('Done: “Make the bed” · Fri, Dec 4')).toBeVisible();
  await expect(friday.getByRole('region', { name: /^Done/ })).toContainText('1 done');
  await thursday.getByRole('button', { name: 'Done: Call mom' }).click();
  await expect(thursday.getByText('All marked.')).toBeVisible();
  await captureScreen(page, testInfo, 'catch-up-marked');

  // Stretch on Friday is left unmarked: it stays blank.
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Unmarked days left blank')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
    .toBe('rgb(239, 235, 227)');
  await expect(onTable(page, 'Call mom')).toHaveCount(0);
  await expect(onTable(page, 'Make the bed')).toBeVisible();
  await expect(onTable(page, 'Stretch')).toBeVisible();

  // Sunday: only Saturday can be offered now.
  await openOn(page, '2026-12-06T08:00:00');
  await expect(banner(page)).toContainText('2 cards from past days aren’t marked.');
  await banner(page).getByRole('link', { name: 'Catch up' }).click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Yesterday · Saturday, December 5',
  ]);
  // Marking every card closes catch-up.
  await page.getByRole('button', { name: 'Skip: Make the bed' }).click();
  await page.getByRole('button', { name: 'Done: Stretch' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('hold a card in catch-up and drag it to a folder, as on Today', async ({ page }, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'One-time', 'Call mom');
  await addCard(page, 'Daily', 'Stretch');
  await addCard(page, 'Recurring', 'Water the plants');
  await openOn(page, '2026-12-05T08:00:00');
  await banner(page).getByRole('link', { name: 'Catch up' }).click();
  const thursday = page.getByRole('region', { name: 'Thursday, December 3' });
  const friday = page.getByRole('region', { name: 'Yesterday · Friday, December 4' });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  // One-time: filed in the folder, and off Today.
  const oneTime = await carryTo(page, 'Call mom', 'Next week', thursday);
  await expect(oneTime.menu).toHaveAccessibleName('Skip “Call mom” to…');
  await captureScreen(page, testInfo, 'catch-up-drag', false);
  await oneTime.drop();
  await expect(page.getByText('Skipped “Call mom” → Next week')).toBeVisible();

  // Daily: that day is skipped, whichever folder it lands on.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const daily = await carryTo(page, 'Stretch', 'Next week', friday);
  await expect(daily.menu).toHaveAccessibleName('Skip “Stretch” on Fri, Dec 4');
  await daily.drop();
  await expect(page.getByText('Skipped “Stretch” · Fri, Dec 4')).toBeVisible();
  await expect(friday.getByRole('article')).toHaveCount(0);

  // Recurring: Thursday's missed time is done on Monday instead.
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const recurring = await carryTo(page, 'Water the plants', 'Monday', thursday);
  await recurring.drop();
  await expect(page.getByText('Skipped “Water the plants” → Monday')).toBeVisible();

  // Stretch on Thursday is still to mark; finish, then the moved cards are where they went.
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(onTable(page, 'Call mom')).toHaveCount(0);
  await expect(onTable(page, 'Water the plants')).toHaveCount(0);
  await openOn(page, '2026-12-07T08:00:00');
  await expect(onTable(page, 'Water the plants')).toBeVisible();
});

test('double-tap a recurring card in catch-up to pick a date for the missed time', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Recurring', 'Water the plants');
  await openOn(page, '2026-12-05T08:00:00');
  await banner(page).getByRole('link', { name: 'Catch up' }).click();
  await page.getByRole('button', { name: 'Skip: Water the plants' }).dblclick();
  const menu = page.getByRole('dialog', { name: 'Skip “Water the plants” to…' });
  await menu.getByRole('button', { name: 'Pick a date…' }).click();
  await menu.getByLabel('Date').fill('2026-12-06');
  await menu.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Skipped “Water the plants” → Sun, Dec 6')).toBeVisible();
  await openOn(page, '2026-12-06T08:00:00');
  await expect(onTable(page, 'Water the plants')).toBeVisible();
});

test('a missed one-time card skipped in catch-up is refiled, as on Today', async ({ page }) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'One-time', 'Call mom');
  await openOn(page, '2026-12-05T08:00:00');
  await banner(page).getByRole('link', { name: 'Catch up' }).click();
  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  const menu = page.getByRole('dialog', { name: 'Skip “Call mom” to…' });
  await menu.getByRole('button', { name: 'File in Next week' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Skipped “Call mom” → Next week')).toBeVisible();
  await expect(onTable(page, 'Call mom')).toHaveCount(0);
});

test('Leave blank on the banner, with Undo', async ({ page }) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Daily', 'Make the bed');
  await openOn(page, '2026-12-05T08:00:00');
  await expect(banner(page)).toContainText('1 card from past days isn’t marked.');
  await banner(page).getByRole('button', { name: 'Leave blank' }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(banner(page)).toBeVisible();
  await banner(page).getByRole('button', { name: 'Leave blank' }).click();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('left open past midnight, the app starts the new day', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T23:58:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Daily', 'Make the bed');
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(page.getByRole('region', { name: 'Done today' })).toContainText('1 done');

  await page.clock.setFixedTime(new Date('2026-12-04T00:03:00'));
  // Coming back to the app (or the next minute's check) notices the new day.
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Friday, December 4')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Done today' })).toHaveCount(0);
  await expect(onTable(page, 'Make the bed')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

test('double-tap Skip on a recurring card to move just this time to a date', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Recurring', 'Water the plants');
  await page.getByRole('button', { name: 'Skip: Water the plants' }).dblclick();
  const menu = page.getByRole('dialog', { name: 'Skip “Water the plants” to…' });
  await expect(menu).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-recurring-double-tap');

  await menu.getByRole('button', { name: 'Pick a date…' }).click();
  await menu.getByLabel('Date').fill('2026-12-05');
  await menu.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Skipped “Water the plants” → Sat, Dec 5')).toBeVisible();
  await expect(onTable(page, 'Water the plants')).toHaveCount(0);

  // It comes back on Saturday, then on its usual Thursday after that.
  await openOn(page, '2026-12-05T08:00:00');
  await expect(onTable(page, 'Water the plants')).toBeVisible();
  await page.getByRole('button', { name: 'Done: Water the plants' }).click();
  await expect(page.getByText('Done: “Water the plants”')).toBeVisible();
  await openOn(page, '2026-12-10T08:00:00');
  await expect(onTable(page, 'Water the plants')).toBeVisible();
});

test('a single tap on Skip still skips a recurring card', async ({ page }) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Recurring', 'Water the plants');
  await page.getByRole('button', { name: 'Skip: Water the plants' }).click();
  await expect(page.getByText('Skipped “Water the plants”')).toBeVisible();
  await expect(onTable(page, 'Water the plants')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
