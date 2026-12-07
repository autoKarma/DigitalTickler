import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the run is the same every time.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
});

/** Writes daily cards into a routine with the card editor's tap alternative. */
async function buildRoutine(page: Page, name: string, items: string[]) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  const rail = page.getByRole('group', { name: 'Routines' });
  const title = page.getByRole('textbox', { name: 'Title' });
  for (const [i, item] of items.entries()) {
    await title.fill(item);
    if (i === 0) {
      await rail.getByRole('button', { name: '+ New routine' }).click();
      await page.getByRole('textbox', { name: 'New routine name' }).fill(name);
      await page.getByRole('button', { name: 'Add', exact: true }).click();
    } else {
      await rail.getByRole('button', { name: new RegExp(`^Add to ${name}`) }).click();
    }
    await expect(title).toHaveValue('');
  }
}

/** Waits until the card has stopped moving and changing size. */
async function settled(locator: Locator) {
  await expect(async () => {
    const a = await locator.boundingBox();
    await locator.page().waitForTimeout(80);
    const b = await locator.boundingBox();
    expect([a?.y, a?.height]).toEqual([b?.y, b?.height]);
  }).toPass();
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });
const routine = (page: Page, name: string) => table(page).getByRole('article', { name });
const items = (page: Page, name: string) => page.getByRole('list', { name: `${name} items` });

test('tick off a routine on Today: the card shrinks, then complete the rest at once', async ({
  page,
}, testInfo) => {
  // Writing six cards first takes a while on the phone project.
  test.slow();
  const morning = ['Make bed', 'Stretch', 'Vitamins', 'Drink water', 'Open curtains', 'Journal'];
  await buildRoutine(page, 'Morning', morning);
  await page.getByRole('link', { name: 'Today' }).click();

  const card = routine(page, 'Morning');
  await expect(card).toBeVisible();
  await expect(items(page, 'Morning').getByRole('listitem')).toHaveCount(6);
  const span = () => card.locator('xpath=ancestor::li[1]').getAttribute('data-span');
  const before = Number(await span());
  expect(before).toBeGreaterThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-routine');

  await card.getByRole('button', { name: 'Done: Make bed' }).click();
  await card.getByRole('button', { name: 'Skip: Stretch' }).click();
  await card.getByRole('button', { name: 'Done: Vitamins' }).click();
  await card.getByRole('button', { name: 'Done: Drink water' }).click();
  await expect(items(page, 'Morning').getByRole('listitem')).toHaveCount(2);
  await expect.poll(async () => Number(await span())).toBeLessThan(before);
  await settled(card);
  await captureScreen(page, testInfo, 'today-routine-ticked');

  await card.getByRole('button', { name: 'Done: all of Morning' }).click();
  await expect(page.getByText('Done: all of “Morning”')).toBeVisible();
  await expect(routine(page, 'Morning')).toHaveCount(0);
  await expect(page.getByText('All done for today.')).toBeVisible();

  await page.getByRole('button', { name: 'Undo' }).last().click();
  await expect(items(page, 'Morning').getByRole('listitem')).toHaveCount(2);
});

test('skip the rest of a routine from its title, or by dragging it to a folder', async ({
  page,
}) => {
  await buildRoutine(page, 'Evening', ['Floss', 'Read']);
  await buildRoutine(page, 'Night', ['Lock doors', 'Charge phone']);
  await page.getByRole('link', { name: 'Today' }).click();

  await routine(page, 'Evening').getByRole('button', { name: 'Skip the rest of Evening' }).click();
  await expect(page.getByText('Skipped the rest of “Evening”')).toBeVisible();
  await expect(routine(page, 'Evening')).toHaveCount(0);

  // Hold the title and carry the card to a folder: the rest is skipped for today.
  const handle = routine(page, 'Night').getByRole('button', { name: 'Done: all of Night' });
  const from = await handle.boundingBox();
  if (!from) throw new Error('no card');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 - 8, { steps: 4 });
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  await expect(menu).toContainText('Skip “Night” for today');
  const target = menu.getByRole('button', { name: 'File in Next week' });
  await expect(async () => {
    const a = await target.boundingBox();
    await page.waitForTimeout(50);
    const b = await target.boundingBox();
    expect(a?.x).toBe(b?.x);
  }).toPass();
  const to = await target.boundingBox();
  if (!to) throw new Error('no folder');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  await page.mouse.up();
  await expect(page.getByText('Skipped the rest of “Night”')).toBeVisible();
  await expect(routine(page, 'Night')).toHaveCount(0);
});

test('bigger routine text in Settings makes the card taller', async ({ page }, testInfo) => {
  await buildRoutine(page, 'Morning', ['Make bed', 'Stretch', 'Vitamins']);
  await page.getByRole('link', { name: 'Today' }).click();
  const slot = routine(page, 'Morning').locator('xpath=ancestor::li[1]');
  const medium = Number(await slot.getAttribute('data-span'));

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('combobox', { name: 'Text size on routine cards' }).selectOption('Large');
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(routine(page, 'Morning')).toHaveAttribute('data-text', 'large');
  expect(Number(await slot.getAttribute('data-span'))).toBeGreaterThanOrEqual(medium);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-routine-large');
});

test('routine titles start at the left; three routines fit across the editor (D-178)', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout');
  await page.setViewportSize({ width: 360, height: 760 });
  await buildRoutine(page, 'Kitchen reset after dinner and dishes', ['Wipe counters']);
  await buildRoutine(page, 'Morning routine', ['Stretch']);
  await buildRoutine(page, 'Evening wind-down', ['Floss']);

  // The editor's rail: three routines side by side on a narrow phone.
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Daily' }).click();
  const rail = page.getByRole('group', { name: 'Routines' });
  const tops = await Promise.all(
    ['Kitchen reset', 'Morning routine', 'Evening wind-down'].map(async (name) => {
      const box = await rail
        .getByRole('button', { name: new RegExp(`^Add to ${name}`) })
        .boundingBox();
      return Math.round(box?.y ?? -1);
    }),
  );
  expect(new Set(tops).size).toBe(1);
  await rail.scrollIntoViewIfNeeded();
  await captureScreen(page, testInfo, 'card-editor-routines-three-across', false);

  // On Today, a long title shows its start, from the left of the title band.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  const title = page.getByRole('heading', { name: 'Kitchen reset after dinner and dishes' });
  await expect(title).toBeVisible();
  const [band, text] = await title.evaluate((h) => {
    const span = h.firstElementChild?.getBoundingClientRect();
    return [h.getBoundingClientRect().left, span?.left ?? -1];
  });
  expect(Math.abs(text - band)).toBeLessThan(1);
  await captureScreen(page, testInfo, 'today-routine-titles');
});
