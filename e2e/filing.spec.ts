import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

async function openEditor(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
}

const rail = (page: Page) => page.getByRole('group', { name: 'File in a tab' });
const railTab = (page: Page, label: string) =>
  rail(page).getByRole('button', { name: `File in ${label}` });
const boxButton = (page: Page, cards: number) =>
  page.getByRole('banner').getByRole('button', {
    name:
      cards === 0 ? 'Card box, empty' : `Card box, ${String(cards)} card${cards === 1 ? '' : 's'}`,
  });

/** Picks the card up by its handle and drops it on `target`, moving like a finger would. */
async function dragCardTo(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const handle = page.getByText('Drag the card to a tab');
  await handle.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('nothing to drag');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 - 10, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  return async () => {
    await page.mouse.up();
  };
}

test('drag a card onto a tab to file it; the pencil edits it later', async ({ page }, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Return library books');
  await expect(page.getByText('Pick a date, or drop the card on a tab.')).toBeVisible();

  const drop = await dragCardTo(page, railTab(page, 'Next week'));
  await captureScreen(page, testInfo, 'card-editor-dragging', false);
  await drop();

  await expect(page.getByText('Filed “Return library books”')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');
  await expect(boxButton(page, 1)).toBeVisible();

  // The toast's Edit opens the card with the pencil screen.
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Return library books');
  await expect(page.getByText('Filed in Next week')).toBeVisible();
  await expect(railTab(page, 'Next week')).toHaveAttribute('aria-current', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-edit');

  // Dropping it on a day tab moves it there, with that day's date.
  const drop2 = await dragCardTo(page, railTab(page, 'Saturday'));
  await drop2();
  await expect(page.getByText('Saved “Return library books”')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
});

test('pick a date and press File, or tap a tab, without dragging', async ({ page }, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Call the dentist');
  await page.getByLabel('Date').fill('2026-12-05');
  await expect(page.getByText(/Dec 5 → files in Saturday/)).toBeVisible();
  await expect(railTab(page, 'Saturday')).toHaveAttribute('aria-current', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-date');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Call the dentist”')).toBeVisible();

  // A tap on a tab files at once.
  await page.getByRole('textbox', { name: 'Title' }).fill('Plan a party');
  await page.getByRole('radio', { name: 'Idea' }).click();
  await railTab(page, 'Summer').click();
  await expect(page.getByText('Filed “Plan a party”')).toBeVisible();

  // So does the keyboard: Tab to a tab, then Enter.
  await page.getByRole('textbox', { name: 'Title' }).fill('Renew passport');
  await railTab(page, 'Next month').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Filed “Renew passport”')).toBeVisible();
  await expect(boxButton(page, 3)).toBeVisible();
});

test('a recurring card gets a repeat schedule with a Start on date', async ({ page }, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Water the plants');
  await page.getByRole('radio', { name: 'Recurring' }).click();
  await expect(rail(page)).toHaveCount(0);

  const repeats = page.getByRole('combobox', { name: 'Repeats' });
  await repeats.selectOption({ label: 'Weekly on Thu' });
  await expect(page.getByLabel('Start on')).toHaveValue('2026-12-03');

  await repeats.selectOption({ label: 'Custom…' });
  await page.getByRole('button', { name: 'Monday', exact: true }).click();
  await page.getByLabel('Every').fill('2');
  await expect(
    page.getByText('Every 2 weeks on Mon, Thu, starting Thu, Dec 3', { exact: false }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-recurring');

  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Water the plants”')).toBeVisible();
  await expect(boxButton(page, 1)).toBeVisible();
});

test('Discard throws a half-written card away, with Undo', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Never mind');
  await page.getByRole('button', { name: 'Discard card' }).click();
  await expect(page.getByText('Discarded “Never mind”')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Never mind');
  // The first toast must be gone, so the one awaited next is the second discard's.
  await expect(page.getByText('Discarded “Never mind”')).toHaveCount(0);

  await page.getByRole('button', { name: 'Discard card' }).click();
  await expect(page.getByText('Discarded “Never mind”')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');
});

test('Delete removes a filed card, with Undo', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Old errand');
  await railTab(page, 'Someday').click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Delete card' }).click();
  await expect(page.getByText('Deleted “Old errand”')).toBeVisible();
  await expect(boxButton(page, 0)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(boxButton(page, 1)).toBeVisible();
});

test('nothing scrolls sideways with the tab rail on screen', async ({ page }) => {
  await openEditor(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
