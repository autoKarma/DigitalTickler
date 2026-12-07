import { expect, test, type Page } from '@playwright/test';
import { carryFrom } from './drag';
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

const boxButton = (page: Page, cards: number) =>
  page.getByRole('banner').getByRole('button', {
    name:
      cards === 0 ? 'Card box, empty' : `Card box, ${String(cards)} card${cards === 1 ? '' : 's'}`,
  });

/** Picks the card up by its handle and carries it onto a slide-out folder (7.4, D-158). */
async function dragCardTo(page: Page, folder: string) {
  const handle = page.getByText('Drag the card to a folder', { exact: true });
  await handle.scrollIntoViewIfNeeded();
  return carryFrom(page, handle, folder);
}

test('drag a card onto a slide-out folder to file it; the pencil edits it later', async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Return library books');
  await expect(page.getByText('Pick a date, or drag the card to a folder.')).toBeVisible();
  // No tab rail: the folders only show while the card is carried (D-158).
  await expect(page.getByRole('group', { name: 'File in a tab' })).toHaveCount(0);
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const { menu, drop } = await dragCardTo(page, 'Next week');
  await expect(menu).toHaveAccessibleName('File “Return library books” in…');
  await captureScreen(page, testInfo, 'card-editor-dragging', false);
  await drop();
  await expect(menu).toBeHidden();

  await expect(page.getByText('Filed “Return library books”')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');
  await expect(boxButton(page, 1)).toBeVisible();

  // The toast's Edit opens the card with the pencil screen.
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Return library books');
  await expect(page.getByText('Filed in Next week')).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-edit');

  // Dropping it on a day's folder moves it there, with that day's date.
  const { drop: drop2 } = await dragCardTo(page, 'Saturday');
  await drop2();
  await expect(page.getByText('Saved “Return library books”')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
});

test('Someday is pinned in view while a one-time card is dragged (D-160)', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Learn Italian');
  const { menu, drop } = await dragCardTo(page, 'Someday');
  await expect(menu.getByRole('button', { name: 'File in Someday' })).toBeInViewport({ ratio: 1 });
  await drop();
  await expect(page.getByText('Filed “Learn Italian”')).toBeVisible();
});

test('pick a date and press File, or tap a quick date, without dragging', async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Call the dentist');
  await page.getByLabel('Date').fill('2026-12-05');
  await expect(page.getByText(/Dec 5 → files in Saturday/)).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-date');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Call the dentist”')).toBeVisible();

  // A far date reaches a season: an idea for next summer.
  await page.getByRole('textbox', { name: 'Title' }).fill('Plan a party');
  await page.getByRole('radio', { name: 'Idea' }).click();
  await page.getByLabel('Date').fill('2027-07-04');
  await expect(page.getByText(/→ files in Summer/)).toBeVisible();
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Plan a party”')).toBeVisible();

  // The keyboard works too: Tab to a quick date, then Enter.
  await page.getByRole('textbox', { name: 'Title' }).fill('Renew passport');
  await page
    .getByRole('group', { name: 'Quick file' })
    .getByRole('button', { name: 'Next month' })
    .focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Filed “Renew passport”')).toBeVisible();
  await expect(boxButton(page, 3)).toBeVisible();
});

test('a recurring card gets a repeat schedule with a Start on date', async ({ page }, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Water the plants');
  await page.getByRole('radio', { name: 'Recurring' }).click();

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
  await page
    .getByRole('group', { name: 'Quick file' })
    .getByRole('button', { name: 'Tomorrow' })
    .click();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Delete card' }).click();
  await expect(page.getByText('Deleted “Old errand”')).toBeVisible();
  await expect(boxButton(page, 0)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(boxButton(page, 1)).toBeVisible();
});

test('nothing scrolls sideways in the card editor', async ({ page }) => {
  await openEditor(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('the card stays picked up while the keyboard closes and the screen grows (D-178)', async ({
  page,
}) => {
  await openEditor(page);
  const size = page.viewportSize() ?? { width: 390, height: 664 };
  // A phone keyboard takes about half the screen.
  await page.setViewportSize({ width: size.width, height: Math.round(size.height / 2) });
  await page.getByRole('textbox', { name: 'Title' }).fill('Return library books');
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();

  // Hold the card by its top corner (the handle is under the File bar in a short window).
  const held = page.getByRole('main').getByRole('article');
  await held.evaluate((el) => {
    el.scrollIntoView({ block: 'start' });
  });
  await expect(async () => {
    const a = await held.boundingBox();
    await page.waitForTimeout(50);
    const b = await held.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  const box = await held.boundingBox();
  if (!box) throw new Error('no card');
  const from = { x: box.x + 12, y: box.y + 12 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y + 8, { steps: 4 });
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();

  // The keyboard closes: the window grows. The card is still being carried.
  await page.setViewportSize(size);
  await page.waitForTimeout(300);
  await expect(menu).toBeVisible();

  const target = menu.getByRole('button', { name: 'File in Next week' });
  await expect(async () => {
    const a = await target.boundingBox();
    await page.waitForTimeout(50);
    const b = await target.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  const to = await target.boundingBox();
  if (!to) throw new Error('no folder');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  await page.mouse.up();
  await expect(page.getByText('Filed “Return library books”')).toBeVisible();
});
