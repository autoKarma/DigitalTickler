import { expect, test, type Page } from '@playwright/test';
import { carryFrom } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Day one is Thursday 3 December 2026; the review day is Sunday (the default).
const THURSDAY = '2026-12-03T10:00:00';

/** Writes a one-time card dated `date` with the editor. */
async function addCard(page: Page, title: string, date: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByLabel('Date').fill(date);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Writes a one-time card and drags it onto a folder with no date (D-158). */
async function addCardIn(page: Page, title: string, folder: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  const handle = page.getByText('Drag the card to a folder', { exact: true });
  await handle.scrollIntoViewIfNeeded();
  const { drop } = await carryFrom(page, handle, folder);
  await drop();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const banner = (page: Page) => page.getByRole('region', { name: 'Weekly review' });

test('weekly review: banner on the review day → Not now → next day → open the review', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date(THURSDAY));
  await page.goto('/');
  await finishFirstRun(page);
  await addCard(page, 'Book the dentist', '2026-12-15');
  await addCard(page, 'Order a gift', '2026-12-22');
  await addCardIn(page, 'Return library books', 'Next week');
  // Not the review day, and no review from before the first open.
  await expect(banner(page)).toHaveCount(0);

  // Sunday: the review is offered.
  await openOn(page, '2026-12-06T09:00:00');
  await expect(banner(page)).toContainText('Weekly review: 3 cards to look over.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-review-banner');

  // Not now: hidden for today, with Undo.
  await banner(page).getByRole('button', { name: 'Not now' }).click();
  await expect(page.getByText('Weekly review put off until tomorrow')).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);

  // Monday: still on offer until next Sunday.
  await openOn(page, '2026-12-07T09:00:00');
  await banner(page).getByRole('link', { name: 'Review' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Weekly review' })).toBeVisible();
  await expect(page.getByText('Sunday, December 6')).toBeVisible();
  const nextWeek = page.getByRole('region', { name: 'Next week' });
  const thisMonth = page.getByRole('region', { name: 'This month' });
  const card = (title: string) => page.getByRole('button', { name: `“${title}”: move or edit` });
  await expect(nextWeek.getByRole('button', { name: /Book the dentist/ })).toBeVisible();
  // The dated card moves on by its date: only the undated one gets a skip.
  await expect(nextWeek.getByText('1 card left here gets a skip.')).toBeVisible();
  await expect(thisMonth.getByRole('button', { name: /Order a gift/ })).toBeVisible();
  await captureScreen(page, testInfo, 'weekly-review');

  // The mini tab folds a section away and back.
  const tab = page.getByRole('button', { name: 'Next week, 2 cards' });
  await tab.click();
  await expect(card('Book the dentist')).toHaveCount(0);
  await tab.click();
  await expect(card('Book the dentist')).toBeVisible();

  // A tap opens the folders, and Edit card.
  await card('Book the dentist').click();
  const menu = page.getByRole('dialog', { name: 'Move “Book the dentist” to…' });
  await expect(menu.getByRole('button', { name: 'Edit card' })).toBeVisible();
  await menu.getByRole('button', { name: 'Cancel' }).click();
  await expect(menu).toHaveCount(0);

  // Hold a card and drag it to a folder: it is moved at once, with Undo.
  const { drop } = await carryFrom(page, card('Order a gift'), 'Someday');
  await drop();
  await expect(page.getByText('Moved “Order a gift” → Someday')).toBeVisible();
  const moved = page.getByRole('region', { name: 'Moved this review' });
  await expect(moved.getByText('→ Someday')).toBeVisible();
  await expect(thisMonth).toHaveCount(0);
  await captureScreen(page, testInfo, 'weekly-review-moved');

  // Finish: the undated Next week card gets a skip; the summary says what happened.
  await page.getByRole('button', { name: 'Finish review' }).click();
  const done = page.getByRole('region', { name: 'Review done' });
  await expect(done.getByText('1 card got a skip:')).toBeVisible();
  await expect(done.getByRole('img', { name: 'Return library books' })).toBeVisible();
  await expect(done.getByText('1 card stays where it was. 1 card was moved.')).toBeVisible();
  await captureScreen(page, testInfo, 'weekly-review-done');

  // Back on Today, the review isn't offered again.
  await done.getByRole('link', { name: 'Back to Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});
