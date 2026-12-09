import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Morning, afternoon and evening on Today (part 11.4b, D-182, D-184).

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

async function startWith(page: Page, cards: [type: string, title: string][]) {
  await page.goto('/');
  await finishFirstRun(page);
  for (const [type, title] of cards) {
    await page.getByRole('link', { name: 'New card' }).click();
    await page.getByRole('radio', { name: type }).click();
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    if (type === 'One-time') await page.getByLabel('Date').fill('2026-12-03');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });
const order = (page: Page) => table(page).getByRole('heading', { level: 3 }).allInnerTexts();

/** Picks a card up by its Done half and waits for the area bars. */
async function pickUp(page: Page, title: string) {
  const half = page.getByRole('button', { name: `Done: ${title}` });
  await expect(async () => {
    const a = await half.boundingBox();
    await page.waitForTimeout(50);
    const b = await half.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  const from = await half.boundingBox();
  if (!from) throw new Error('no card');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 - 8, { steps: 4 });
  await expect(page.getByTestId('area-bars')).toBeVisible();
  // Let the bars and the folders finish sliding in.
  await page.waitForTimeout(400);
}

/** Moves the carried card to `x` (a fraction of the width) and the middle of `target`. */
async function moveOver(page: Page, target: Locator, x = 0.5) {
  const box = await target.boundingBox();
  if (!box) throw new Error('no target');
  await page.mouse.move(box.x + box.width * x, box.y + box.height / 2, { steps: 12 });
}

test('drop a card on an area bar: it goes to the end of that area, with the area’s name above', async ({
  page,
}, testInfo) => {
  await startWith(page, [
    ['Daily', 'Stretch'],
    ['Daily', 'Make the bed'],
    ['One-time', 'Pay rent'],
  ]);
  // Daily cards first; the two made in the same second in either order.
  expect((await order(page)).at(-1)).toBe('Pay rent');
  await expect(table(page).getByText('Afternoon', { exact: true })).toBeVisible();

  await pickUp(page, 'Make the bed');
  await moveOver(page, page.getByTestId('area-bar-morning'));
  await expect(page.getByTestId('area-bar-morning')).toHaveAttribute('data-over', 'true');
  await captureScreen(page, testInfo, 'areas-carry', false);
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(['Make the bed', 'Stretch', 'Pay rent']);
  await expect(table(page).getByText('Morning', { exact: true })).toBeVisible();

  await pickUp(page, 'Stretch');
  await moveOver(page, page.getByTestId('area-bar-evening'));
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual(['Make the bed', 'Pay rent', 'Stretch']);
  await expect(page.getByTestId('area-bars')).toBeHidden();
  await expect(page.getByRole('dialog')).toBeHidden();
  // Let the cards settle in their new places.
  await page.waitForTimeout(600);
  await captureScreen(page, testInfo, 'areas-table', false);

  // The daily cards remember their area.
  await page.reload();
  await expect.poll(() => order(page)).toEqual(['Make the bed', 'Pay rent', 'Stretch']);
});

test('drop a card on another: before it on its left half, after it on its right half', async ({
  page,
}) => {
  await startWith(page, [
    ['Daily', 'Stretch'],
    ['Daily', 'Make the bed'],
    ['Daily', 'Water plants'],
  ]);
  // Made in the same second, the cards' first order is by id: read it.
  const [first = '', second = '', third = ''] = await order(page);
  // The first card lies in the first column on a phone and on a wide screen alike.
  const slotOf = (title: string) =>
    table(page)
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { name: title }) });

  await pickUp(page, third);
  await moveOver(page, slotOf(first), 0.2);
  await expect(slotOf(first)).toHaveAttribute('data-drop', 'before');
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual([third, first, second]);

  await pickUp(page, third);
  // On a phone the folders cover the right part of the second column: aim at what shows.
  const box = await slotOf(first).boundingBox();
  const menu = await page.getByRole('dialog').boundingBox();
  if (!box || !menu) throw new Error('no card or folders');
  const shows = Math.min(box.x + box.width, menu.x) - box.x;
  await page.mouse.move(box.x + shows * 0.9, box.y + box.height / 2, { steps: 12 });
  await expect(slotOf(first)).toHaveAttribute('data-drop', 'after');
  await page.mouse.up();
  await expect.poll(() => order(page)).toEqual([first, third, second]);
});

test('a card dropped back where it was, or carried to a folder, is not moved between areas', async ({
  page,
}) => {
  await startWith(page, [
    ['Daily', 'Stretch'],
    ['One-time', 'Pay rent'],
  ]);
  await pickUp(page, 'Pay rent');
  const menu = page.getByRole('dialog');
  await moveOver(page, menu.getByRole('button', { name: 'File in Next week' }));
  await page.mouse.up();
  await expect(page.getByText('Skipped “Pay rent” → Next week')).toBeVisible();
  expect(await order(page)).toEqual(['Stretch']);
});

test('with Time of day turned on: rename an area, move a card from the menu by keyboard, and pick a daily card’s area in the editor', async ({
  page,
}, testInfo) => {
  await startWith(page, [
    ['Daily', 'Stretch'],
    ['One-time', 'Pay rent'],
  ]);
  // Off by default: the tapped menu has no row.
  await page.getByRole('button', { name: 'Skip: Pay rent' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Time of day' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('checkbox', { name: /Time of day in the menu and editor/ }).check();
  const morning = page.getByRole('textbox', { name: 'Name of the morning area' });
  await morning.fill('Early');
  await morning.blur();
  await page.getByRole('link', { name: 'Today' }).click();

  // By keyboard: open the menu on the Skip half, then pick the area with the arrow keys.
  await page.getByRole('button', { name: 'Skip: Pay rent' }).focus();
  await page.keyboard.press('Enter');
  const row = page.getByRole('dialog').getByRole('group', { name: 'Time of day' });
  await expect(row.getByRole('radio', { name: 'Afternoon' })).toBeChecked();
  // Let the folders finish sliding in.
  await page.waitForTimeout(400);
  await captureScreen(page, testInfo, 'areas-menu-row', false);
  await row.getByRole('radio', { name: 'Afternoon' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect.poll(() => order(page)).toEqual(['Pay rent', 'Stretch']);
  await expect(table(page).getByText('Early', { exact: true })).toBeVisible();

  // The daily card's usual area, in its editor.
  await page.getByRole('button', { name: 'Edit Stretch' }).click();
  const editorRow = page.getByRole('group', { name: 'Time of day' });
  await editorRow.getByRole('radio', { name: 'Evening' }).check();
  await captureScreen(page, testInfo, 'card-editor-time-of-day', false);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(table(page).getByText('Evening', { exact: true })).toBeVisible();
  expect(await order(page)).toEqual(['Pay rent', 'Stretch']);
});
