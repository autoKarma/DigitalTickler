import { expect, test, type Page } from '@playwright/test';
import { carryTo } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

const TODAY = '2026-12-03';

/** Writes cards with the editor: daily cards, or other cards dated today. */
async function addCards(
  page: Page,
  type: 'Daily' | 'One-time' | 'Project' | 'Idea',
  titles: string[],
) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: type }).click();
  for (const title of titles) {
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    if (type !== 'Daily') await page.getByLabel('Date').fill(TODAY);
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

async function start(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
}

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });
const cardsOnTable = (page: Page) => table(page).getByRole('article');
const pile = (page: Page) => page.getByRole('region', { name: 'Done today' });

test('complete a card: it leaves a gap and lands on the pile; Condense closes the gap', async ({
  page,
}, testInfo) => {
  await start(page);
  await addCards(page, 'Daily', ['Make the bed', 'Water plants']);
  await addCards(page, 'One-time', ['Call mom', 'Pay rent']);
  await expect(cardsOnTable(page)).toHaveCount(4);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today');

  await page.getByRole('button', { name: 'Done: Water plants' }).click();
  await expect(page.getByText('Done: “Water plants”')).toBeVisible();
  await expect(cardsOnTable(page)).toHaveCount(3);
  await expect(table(page).locator('li[data-empty]')).toHaveCount(1);
  await expect(pile(page).getByText('1 done')).toBeVisible();

  await page.getByRole('button', { name: 'Done: Call mom' }).click();
  await expect(pile(page).getByText('2 done')).toBeVisible();
  // Condense sits in the heading row, beside "Today", not above the cards.
  const condense = await page.getByRole('button', { name: 'Condense' }).boundingBox();
  const date = await page.getByText('Thursday, December 3').boundingBox();
  if (!condense || !date) throw new Error('missing Condense or date');
  expect(condense.y).toBeLessThan(date.y + date.height);
  await captureScreen(page, testInfo, 'today-gaps');

  // The gaps and the pile are still there after the app is reopened.
  await page.reload();
  await expect(table(page).locator('li[data-empty]')).toHaveCount(2);
  await expect(pile(page).getByText('2 done')).toBeVisible();

  await page.getByRole('button', { name: 'Condense' }).click();
  await expect(table(page).locator('li[data-empty]')).toHaveCount(0);
  await expect(table(page).getByRole('listitem')).toHaveCount(2);
  await expect(pile(page).getByText('2 done')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Condense' })).toHaveCount(0);
});

test('undo a completion', async ({ page }) => {
  await start(page);
  await addCards(page, 'One-time', ['Call mom']);
  await page.getByRole('button', { name: 'Done: Call mom' }).click();
  await expect(cardsOnTable(page)).toHaveCount(0);
  await expect(page.getByText('All done for today.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(cardsOnTable(page)).toHaveCount(1);
  await expect(pile(page)).toHaveCount(0);
});

test('skip a one-time card: it leaves the table and is filed on a tab straight away', async ({
  page,
}, testInfo) => {
  await start(page);
  await addCards(page, 'One-time', ['Call mom', 'Pay rent', 'Buy stamps']);
  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  const dialog = page.getByRole('dialog', { name: 'Skip “Call mom” to…' });
  await expect(dialog).toBeVisible();
  // The others have already moved up; no gap is left.
  await expect(cardsOnTable(page)).toHaveCount(2);
  await expect(table(page).locator('li[data-empty]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-skip', false);

  await dialog.getByRole('button', { name: 'File in Next week' }).click();
  await expect(page.getByText('Skipped “Call mom” → Next week')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await expect(cardsOnTable(page)).toHaveCount(2);
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Card box, 3 cards' }),
  ).toBeVisible();
});

test('hold a card and drag it to a folder in the slide-out menu: it is skipped', async ({
  page,
}, testInfo) => {
  await start(page);
  await addCards(page, 'Daily', ['Water plants']);
  await addCards(page, 'One-time', ['Call mom']);
  const { menu, drop } = await carryTo(page, 'Call mom', 'Saturday');
  await expect(menu).toHaveAccessibleName('Skip “Call mom” to…');
  // The other six days, Next week and This month are always there.
  for (const folder of ['Friday', 'Sunday', 'Wednesday', 'Next week', 'This month']) {
    await expect(menu.getByRole('button', { name: `File in ${folder}` })).toBeVisible();
  }
  await expect(menu.getByRole('button', { name: 'File in Thursday' })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-drag', false);
  await drop();
  await expect(page.getByText('Skipped “Call mom” → Saturday')).toBeVisible();
  await expect(menu).toHaveCount(0);
  await expect(cardsOnTable(page)).toHaveCount(1);
  await expect(table(page).locator('li[data-empty]')).toHaveCount(0);

  // A daily card dropped on any folder is skipped for today only.
  const daily = await carryTo(page, 'Water plants', 'Next week');
  await daily.drop();
  await expect(page.getByText('Skipped “Water plants”')).toBeVisible();
  await expect(page.getByText('Nothing on today’s tab.')).toBeVisible();
});

test('a card dropped back on the table stays, and is not completed', async ({ page }) => {
  await start(page);
  await addCards(page, 'One-time', ['Call mom']);
  const from = await page.getByRole('button', { name: 'Done: Call mom' }).boundingBox();
  if (!from) throw new Error('no card');
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 30, { steps: 4 });
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.move(from.x + 20, from.y + 20, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cardsOnTable(page)).toHaveCount(1);
  await expect(pile(page)).toHaveCount(0);
});

test('skip a one-time card to a date, or keep it for today', async ({ page }) => {
  await start(page);
  await addCards(page, 'One-time', ['Call mom']);
  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  await page.getByRole('button', { name: 'Keep it for today' }).click();
  await expect(cardsOnTable(page)).toHaveCount(1);

  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Pick a date…' }).click();
  await page.getByRole('dialog').getByLabel('Date').fill('2026-12-10');
  await page.getByRole('dialog').getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Skipped “Call mom” → Thu, Dec 10')).toBeVisible();
  await expect(cardsOnTable(page)).toHaveCount(0);
});

test('skip a daily card: the others move up', async ({ page }) => {
  await start(page);
  await addCards(page, 'Daily', ['Make the bed', 'Water plants', 'Stretch']);
  await page.getByRole('button', { name: 'Skip: Make the bed' }).click();
  await expect(page.getByText('Skipped “Make the bed”')).toBeVisible();
  await expect(table(page).getByRole('listitem')).toHaveCount(2);
  await expect(table(page).locator('li[data-empty]')).toHaveCount(0);
});

test('with gaps turned off in Settings, completed cards leave no gap', async ({ page }) => {
  await start(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const gaps = page.getByRole('checkbox', { name: /Leave a gap where completed cards were/ });
  await gaps.click();
  await expect(gaps).not.toBeChecked();
  await addCards(page, 'Daily', ['Make the bed', 'Water plants']);
  await page.getByRole('button', { name: 'Done: Make the bed' }).click();
  await expect(pile(page).getByText('1 done')).toBeVisible();
  await expect(table(page).getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Condense' })).toHaveCount(0);
});

test('an idea moves from its right half, with no skip; the pencil edits it', async ({
  page,
}, testInfo) => {
  await start(page);
  await addCards(page, 'Idea', ['Learn pottery', 'Plan a garden']);
  await page.getByRole('button', { name: 'Edit Learn pottery' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();

  await page.getByRole('button', { name: 'Move: Learn pottery' }).click();
  const menu = page.getByRole('dialog', { name: 'Move “Learn pottery” to…' });
  await expect(menu).toBeVisible();
  await expect(page.getByText('Filed “Plan a garden”')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-idea-move');
  await menu.getByRole('button', { name: 'File in Someday' }).click();
  await expect(page.getByText('Moved “Learn pottery” → Someday')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Done: Learn pottery' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Done: Plan a garden' })).toBeVisible();
});

test('on a short screen, Someday stays in view for an idea without scrolling (D-115)', async ({
  page,
}, testInfo) => {
  await start(page);
  await addCards(page, 'Idea', ['Learn pottery']);
  // A phone turned sideways: not even the eight fixed folders fit.
  await page.setViewportSize({ width: 740, height: 360 });
  await page.getByRole('button', { name: 'Move: Learn pottery' }).click();
  const menu = page.getByRole('dialog', { name: 'Move “Learn pottery” to…' });
  const someday = menu.getByRole('button', { name: 'File in Someday' });
  await expect(someday).toHaveCount(1);
  await expect(someday).toBeInViewport({ ratio: 1 });
  await menu.getByRole('button', { name: 'Pick a date…' }).click();
  await expect(someday).toBeInViewport({ ratio: 1 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-idea-move-short');
  await someday.click();
  await expect(page.getByText('Moved “Learn pottery” → Someday')).toBeVisible();
});

test('Someday stays in view for a one-time card too (D-160)', async ({ page }) => {
  await start(page);
  await addCards(page, 'One-time', ['Call mom']);
  await page.setViewportSize({ width: 740, height: 360 });
  await page.getByRole('button', { name: 'Skip: Call mom' }).click();
  const menu = page.getByRole('dialog', { name: 'Skip “Call mom” to…' });
  const someday = menu.getByRole('button', { name: 'File in Someday' });
  await expect(someday).toHaveCount(1);
  await expect(someday).toBeInViewport({ ratio: 1 });
  await someday.click();
  await expect(page.getByText(/“Call mom” → Someday/)).toBeVisible();
});

test('a project moves from its right half too', async ({ page }) => {
  await start(page);
  await addCards(page, 'Project', ['Kitchen remodel']);
  await page.getByRole('button', { name: 'Move: Kitchen remodel' }).click();
  await page
    .getByRole('dialog', { name: 'Move “Kitchen remodel” to…' })
    .getByRole('button', { name: 'File in Someday' })
    .click();
  await expect(page.getByText('Moved “Kitchen remodel” → Someday')).toBeVisible();
});

test('8 cards fit on one screen; more scroll; nothing scrolls sideways', async ({
  page,
}, testInfo) => {
  await start(page);
  const titles = Array.from({ length: 14 }, (_, i) => `Task ${String(i + 1)}`);
  await addCards(page, 'Daily', titles);
  await expect(cardsOnTable(page)).toHaveCount(14);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('no viewport');
  const boxes = await cardsOnTable(page).evaluateAll((cards) =>
    cards.map((card) => card.getBoundingClientRect().bottom),
  );
  const visible = boxes.filter((bottom) => bottom <= viewport.height + 1);
  expect(visible.length).toBeGreaterThanOrEqual(8);
  expect(boxes.length - visible.length).toBeGreaterThan(0);
  // The middle of every Skip half is the Skip half, not the pencil's tap area.
  const covered = await table(page)
    .locator('button[data-half="skip"]')
    .evaluateAll((halves) =>
      halves
        .filter((half) => {
          const r = half.getBoundingClientRect();
          if (r.bottom > window.innerHeight) return false;
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return hit === null || !half.contains(hit);
        })
        .map((half) => half.getAttribute('aria-label')),
    );
  expect(covered).toEqual([]);
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(sideways).toBe(false);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'today-eight', false);
});
