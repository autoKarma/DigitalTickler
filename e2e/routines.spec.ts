import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the run is the same every time.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: 'Daily' }).click();
});

const rail = (page: Page) => page.getByRole('group', { name: 'Routines' });

/** Picks the card up by its grip and carries it onto `target`; returns a drop(). */
async function dragCardTo(page: Page, target: Locator) {
  const handle = page.getByText('Drag the card to a routine');
  await target.scrollIntoViewIfNeeded();
  await handle.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  if (!from) throw new Error('no grip');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 - 10, { steps: 4 });
  // The rail may be below the fold on a phone: aim once it's where it will stay.
  await target.scrollIntoViewIfNeeded();
  const to = await target.boundingBox();
  if (!to) throw new Error('no target');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  return () => page.mouse.up();
}

test('drag a daily card onto "+ New routine", name it, then tap it for the next card', async ({
  page,
}, testInfo) => {
  const title = page.getByRole('textbox', { name: 'Title' });

  // Without a title, the card can't go in a routine.
  const empty = await dragCardTo(page, rail(page).getByRole('button', { name: '+ New routine' }));
  await empty();
  await expect(page.getByRole('alert')).toHaveText('Give the card a title first.');
  await expect(page.getByRole('textbox', { name: 'New routine name' })).toHaveCount(0);

  await title.fill('Stretch');
  const drop = await dragCardTo(page, rail(page).getByRole('button', { name: '+ New routine' }));
  await captureScreen(page, testInfo, 'card-editor-routine-dragging', false);
  await drop();
  const name = page.getByRole('textbox', { name: 'New routine name' });
  await expect(name).toBeFocused();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-routine-name');
  await name.fill('Morning');
  await name.press('Enter');

  await expect(page.getByText('Added to “Morning”')).toBeVisible();
  await expect(title).toHaveValue('');
  await expect(page.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
  await expect(rail(page).getByRole('button', { name: 'Add to Morning, 1 card' })).toBeVisible();

  // The tap alternative: type the next card and tap the routine.
  await title.fill('Drink water');
  await rail(page).getByRole('button', { name: 'Add to Morning, 1 card' }).click();
  // The first toast can still be sliding out as this one comes in: check the newest.
  await expect(page.getByText('Added to “Morning”').last()).toBeVisible();
  await expect(rail(page).getByRole('button', { name: 'Add to Morning, 2 cards' })).toBeVisible();
  await title.fill('Read');
  await captureScreen(page, testInfo, 'card-editor-routines');
});

test('drag a daily card onto an existing routine; the pencil moves it out again', async ({
  page,
}, testInfo) => {
  const title = page.getByRole('textbox', { name: 'Title' });
  await title.fill('Floss');
  await rail(page).getByRole('button', { name: '+ New routine' }).click();
  await page.getByRole('textbox', { name: 'New routine name' }).fill('Evening');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Added to “Evening”')).toBeVisible();

  await title.fill('Journal');
  const drop = await dragCardTo(
    page,
    rail(page).getByRole('button', { name: 'Add to Evening, 1 card' }),
  );
  await drop();
  await expect(page.getByText('Added to “Evening”')).toBeVisible();
  await expect(rail(page).getByRole('button', { name: 'Add to Evening, 2 cards' })).toBeVisible();

  // The toast's Edit opens the card: it is in Evening, and can be taken out. (The first
  // card's toast may still be on its way out.)
  await page.getByRole('button', { name: 'Edit' }).last().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(title).toHaveValue('Journal');
  const current = rail(page).getByRole('button', { name: 'In Evening, 2 cards' });
  await expect(current).toHaveAttribute('aria-current', 'true');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-routine-pencil');
  await rail(page).getByRole('button', { name: 'Not in a routine' }).click();
  await expect(page.getByText('Taken out of “Evening”')).toBeVisible();
});
