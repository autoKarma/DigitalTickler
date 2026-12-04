import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the run is the same every time.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  // Start a routine with one card from the card editor.
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Make bed');
  await page.getByRole('button', { name: '+ New routine' }).click();
  await page.getByRole('textbox', { name: 'New routine name' }).fill('Morning');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Added to “Morning”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
});

const itemsOnScreen = (page: Page) => page.getByRole('list', { name: 'Items' }).getByRole('link');
const itemsOnCard = (page: Page, name: string) =>
  page.getByRole('list', { name: `${name} items` }).getByRole('button', { name: /^Done: / });

test('build a routine from inside it: add items, rename, reorder, take one out', async ({
  page,
}, testInfo) => {
  await page.getByRole('button', { name: 'Edit Morning' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Routine' })).toBeVisible();

  // + Add item: type, Enter, and the field is ready for the next.
  const add = page.getByRole('textbox', { name: 'Add an item to Morning' });
  for (const title of ['Stretch', 'Vitamins', 'Drink water']) {
    await add.fill(title);
    await add.press('Enter');
    await expect(itemsOnScreen(page).last()).toHaveText(title);
    await expect(add).toHaveValue('');
    await expect(add).toBeFocused();
  }

  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Early start');
  await name.press('Enter');

  // Drag Drink water to the top by its handle.
  const handle = page.getByRole('button', { name: 'Move Drink water' });
  const target = page.getByRole('button', { name: 'Move Make bed' });
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('no handles');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y - 10, { steps: 4 });
  await page.mouse.move(to.x + to.width / 2, to.y + 4, { steps: 12 });
  await page.mouse.up();
  await expect(itemsOnScreen(page)).toHaveText(['Drink water', 'Make bed', 'Stretch', 'Vitamins']);

  // Move mode: ▲ ▼ on each line. dnd-kit ignores clicks for 50 ms after a drop, so a tap
  // that soon after the drag can be lost: tap again until Reorder is on.
  const reorder = page.getByRole('button', { name: /^(Reorder|Done)$/ });
  await expect(async () => {
    if ((await reorder.getAttribute('aria-pressed')) !== 'true') await reorder.click();
    await expect(reorder).toHaveAttribute('aria-pressed', 'true', { timeout: 500 });
  }).toPass();
  await page.getByRole('button', { name: 'Move Vitamins up' }).click();
  await expect(itemsOnScreen(page)).toHaveText(['Drink water', 'Make bed', 'Vitamins', 'Stretch']);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'routine-screen-reorder');
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  await page.getByRole('button', { name: 'Take Stretch out of the routine' }).click();
  await expect(page.getByText('Took “Stretch” out of “Early start”')).toBeVisible();
  await expect(itemsOnScreen(page)).toHaveText(['Drink water', 'Make bed', 'Vitamins']);
  await captureScreen(page, testInfo, 'routine-screen');

  // Today shows the routine as it is now; Stretch is a daily card of its own.
  await page.getByRole('link', { name: 'Today' }).click();
  // Each line starts with the title; its numbers follow (part 5.3).
  await expect(itemsOnCard(page, 'Early start')).toHaveText([
    /^Drink water/,
    /^Make bed/,
    /^Vitamins/,
  ]);
  await expect(
    page.getByRole('list', { name: 'Today’s cards' }).getByRole('heading', { name: 'Stretch' }),
  ).toBeVisible();
});

test('delete a routine: its cards stay on Today; Undo brings it back', async ({ page }) => {
  await page.getByRole('button', { name: 'Edit Morning' }).click();
  await page.getByRole('textbox', { name: 'Add an item to Morning' }).fill('Stretch');
  await page.getByRole('textbox', { name: 'Add an item to Morning' }).press('Enter');
  await expect(itemsOnScreen(page)).toHaveCount(2);

  await page.getByRole('button', { name: 'Delete routine' }).click();
  await expect(page.getByText('Deleted “Morning”. Its cards stay on Today.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  const table = page.getByRole('list', { name: 'Today’s cards' });
  await expect(table.getByRole('heading', { name: 'Make bed' })).toBeVisible();
  await expect(table.getByRole('heading', { name: 'Stretch' })).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(itemsOnCard(page, 'Morning')).toHaveText([/^Make bed/, /^Stretch/]);
});
