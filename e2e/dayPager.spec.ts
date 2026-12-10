import { expect, test, type Locator, type Page } from '@playwright/test';
import { openHousehold } from './household';
import { captureScreen } from './screenshot';

// Swiping between days on Today (13.5, D-198, D-200): a finger swipe on the phone, the ‹ ›
// buttons on desktop. The household's Monday, 7 December 2026.

/** Waits for the new day to finish sliding in. */
async function settled(page: Page) {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

const phone = () => test.info().project.name === 'phone';
const heading = (page: Page) => page.getByRole('heading', { level: 1 });

/** Swipes sideways by `dx` px from the middle of `from` with a finger (CDP touch events). */
async function swipe(page: Page, from: Locator, dx: number, dy = 0) {
  const box = await from.boundingBox();
  if (!box) throw new Error('nothing to swipe');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', tx: number, ty: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x: tx, y: ty }],
    });
  await touch('touchStart', x, y);
  for (let i = 1; i <= 8; i += 1) {
    await touch('touchMove', x + (dx * i) / 8, y + (dy * i) / 8);
    await page.waitForTimeout(16);
  }
  await touch('touchEnd', x + dx, y + dy);
}

/** The next day (+1) or the one before (-1): swiped on the phone, a button on desktop. */
async function go(page: Page, step: 1 | -1) {
  if (phone()) {
    await expect(heading(page)).toBeInViewport();
    await settled(page);
    await swipe(page, heading(page), step === 1 ? -160 : 160);
  } else {
    await page.getByRole('button', { name: step === 1 ? /^Next day/ : /^Previous day/ }).click();
  }
}

test('see yesterday and tomorrow from Today, and come back', async ({ page }, testInfo) => {
  await openHousehold(page, testInfo);
  // A card for tomorrow.
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Buy stamps');
  await page.getByLabel('Date').fill('2026-12-08');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Buy stamps”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(heading(page)).toHaveText('Today');

  // Tomorrow: its card, laid out as on Today, without daily cards or routines.
  if (phone()) {
    // The swipe starts on a card: it changes the day and doesn't tap the card.
    await swipe(page, page.getByRole('article', { name: /Call the dentist/ }), -160);
  } else {
    await go(page, 1);
  }
  await expect(heading(page)).toHaveText('Tomorrow');
  await expect(page.getByText('Tuesday, December 8')).toBeVisible();
  const tomorrow = page.getByRole('list', { name: 'Cards on this day' });
  await expect(tomorrow.getByRole('article')).toHaveCount(1);
  await expect(tomorrow.getByRole('heading', { name: 'Buy stamps' })).toBeVisible();
  await expect(page.getByText('Water the plants')).toHaveCount(0);
  await settled(page);
  await captureScreen(page, testInfo, 'day-tomorrow');

  // Yesterday: what was done, skipped and left unmarked.
  await go(page, -1);
  await expect(heading(page)).toHaveText('Today');
  await go(page, -1);
  await expect(heading(page)).toHaveText('Yesterday');
  const done = page.getByRole('region', { name: 'Done', exact: true });
  await expect(done.getByRole('button')).toHaveCount(5);
  await expect(done.getByRole('button', { name: 'Walk the dog' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Skipped' }).getByText('Nothing skipped.'),
  ).toBeVisible();
  await settled(page);
  await captureScreen(page, testInfo, 'day-yesterday');

  // Friday: the water bill was due and left unmarked; Get up was skipped.
  await go(page, -1);
  await go(page, -1);
  await expect(heading(page)).toHaveText('Friday');
  await expect(
    page
      .getByRole('region', { name: 'Not marked' })
      .getByRole('button', { name: 'Pay the water bill' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Skipped' })
      .getByRole('button', { name: 'Get up before everyone else' }),
  ).toBeVisible();

  // Back to today: nothing on the table was tapped by the swipes.
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(heading(page)).toHaveText('Today');
  await expect(page.getByRole('article', { name: /Call the dentist/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Done today' })).toHaveCount(0);
});

test('a week ahead at most; next Monday has the laundry', async ({ page }, testInfo) => {
  await openHousehold(page, testInfo);
  const next = page.getByRole('button', { name: /^Next day/ });
  for (let i = 0; i < 7; i += 1) await next.click();
  await expect(heading(page)).toHaveText('Next Monday');
  await expect(next).toBeDisabled();
  await expect(
    page.getByRole('list', { name: 'Cards on this day' }).getByRole('heading', { name: 'Laundry' }),
  ).toBeVisible();
  // A swipe past the last day springs back.
  if (phone()) {
    await swipe(page, heading(page), -160);
    await expect(heading(page)).toHaveText('Next Monday');
  }
});

test('opening a card from another day comes back to that day', async ({ page }, testInfo) => {
  await openHousehold(page, testInfo);
  await page.getByRole('button', { name: /^Previous day/ }).click();
  await page
    .getByRole('region', { name: 'Done', exact: true })
    .getByRole('button', { name: 'Walk the dog' })
    .click();
  // A tap offers a new mark (13.7); Open card opens it.
  await page.getByRole('button', { name: 'Open card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await page.goBack();
  await expect(heading(page)).toHaveText('Yesterday');
});

test('scrolling up and down doesn’t change the day', async ({ page }, testInfo) => {
  test.skip(!phone(), 'a finger only');
  await openHousehold(page, testInfo);
  await swipe(page, page.getByRole('article', { name: /Call the dentist/ }), 30, -200);
  await page.waitForTimeout(300);
  await expect(heading(page)).toHaveText('Today');
});

// Finishing a card from a day ahead (13.6, D-201).
test('finish tomorrow’s card today: it goes on today’s done pile, and can be put back', async ({
  page,
}, testInfo) => {
  await openHousehold(page, testInfo);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Buy stamps');
  await page.getByLabel('Date').fill('2026-12-08');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Buy stamps”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();

  await go(page, 1);
  await expect(heading(page)).toHaveText('Tomorrow');
  await settled(page);
  await page.getByRole('button', { name: 'Done: Buy stamps' }).click();
  await expect(page.getByText('Done today: “Buy stamps”')).toBeVisible();
  await expect(page.getByText('Nothing comes up on this day.')).toBeVisible();
  await expect(page.getByText('Filed “Buy stamps”')).toHaveCount(0);
  await settled(page);
  await captureScreen(page, testInfo, 'day-finished-ahead');

  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(heading(page)).toHaveText('Today');
  const pile = page.getByRole('region', { name: 'Done today' });
  await expect(pile.getByText('1 done')).toBeVisible();
  await pile.getByRole('button').click();
  await page.getByRole('button', { name: 'Put “Buy stamps” back in Tuesday' }).click();
  await expect(page.getByRole('region', { name: 'Done today' })).toHaveCount(0);

  await go(page, 1);
  await expect(page.getByRole('button', { name: 'Done: Buy stamps' })).toBeEnabled();
});

test('a later laundry can’t be done ahead while this Monday’s waits', async ({
  page,
}, testInfo) => {
  await openHousehold(page, testInfo);
  for (let i = 0; i < 7; i += 1) await page.getByRole('button', { name: /^Next day/ }).click();
  await expect(page.getByRole('button', { name: 'Done: Laundry' })).toBeDisabled();
});

// A project on a day ahead works as on Today (D-202).
test('a project on a day ahead: tick a subtask, schedule one, move it', async ({
  page,
}, testInfo) => {
  await openHousehold(page, testInfo);
  await page.goto('/#/card/h-hall');
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await page.getByLabel('Date').fill('2026-12-09');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(heading(page)).toHaveText('Today');

  await go(page, 1);
  await go(page, 1);
  await expect(heading(page)).toHaveText('Wednesday');
  await settled(page);
  const day = page.getByRole('list', { name: 'Cards on this day' });
  await expect(day.getByRole('heading', { name: 'Paint the hall' })).toBeVisible();
  await expect(day.getByRole('button', { name: 'Done: Paint the hall' })).toBeEnabled();

  // Tick a subtask on the card.
  await day.getByRole('checkbox', { name: /Tape the edges/ }).click();
  await expect(day.getByRole('checkbox', { name: /Tape the edges/ })).toBeChecked();
  await settled(page);
  await captureScreen(page, testInfo, 'day-ahead-project');

  // Schedule one from its line.
  await day.getByRole('button', { name: 'Schedule “First coat”' }).click();
  await page.getByRole('button', { name: 'File in Next week' }).click();
  await expect(
    day.getByRole('button', { name: /^Schedule “First coat”, in Next week/ }),
  ).toBeVisible();
  await expect(heading(page)).toHaveText('Wednesday');

  // Move the project to next week.
  // The lines cover the middle of the move half; a person taps its ▷▷ at the top.
  await day
    .getByRole('button', { name: 'Move: Paint the hall' })
    .click({ position: { x: 30, y: 16 } });
  await page.getByRole('button', { name: 'File in Next week' }).click();
  await expect(page.getByText('Moved “Paint the hall” → Next week')).toBeVisible();
  await expect(page.getByText('Nothing comes up on this day.')).toBeVisible();
  await expect(heading(page)).toHaveText('Wednesday');
});

// Changing a past day (13.7, D-203).
test('change yesterday’s marks, and finish Friday’s bill or take it back', async ({
  page,
}, testInfo) => {
  await openHousehold(page, testInfo);
  await go(page, -1);
  await expect(heading(page)).toHaveText('Yesterday');
  await settled(page);
  const region = (name: string) => page.getByRole('region', { name, exact: true });

  // Walk the dog was done; it wasn't after all.
  await region('Done').getByRole('button', { name: 'Walk the dog' }).click();
  const sheet = page.getByRole('dialog', { name: '“Walk the dog”' });
  await expect(sheet).toContainText('· Done');
  await settled(page);
  await captureScreen(page, testInfo, 'day-past-mark');
  await sheet.getByRole('button', { name: /^Mark skipped/ }).click();
  await expect(page.getByText(/^Skipped “Walk the dog” · /)).toBeVisible();
  await expect(region('Skipped').getByRole('button', { name: 'Walk the dog' })).toBeVisible();
  await expect(region('Done').getByRole('button')).toHaveCount(4);

  await region('Skipped').getByRole('button', { name: 'Walk the dog' }).click();
  await page.getByRole('button', { name: /^Clear mark/ }).click();
  await expect(region('Not marked').getByRole('button', { name: 'Walk the dog' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(region('Skipped').getByRole('button', { name: 'Walk the dog' })).toBeVisible();

  // Friday: the water bill was paid that day, so it leaves today's table.
  await go(page, -1);
  await go(page, -1);
  await expect(heading(page)).toHaveText('Friday');
  await settled(page);
  await region('Not marked').getByRole('button', { name: 'Pay the water bill' }).click();
  await page.getByRole('button', { name: /^Mark done/ }).click();
  await expect(region('Done').getByRole('button', { name: 'Pay the water bill' })).toBeVisible();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('article', { name: /Pay the water bill/ })).toHaveCount(0);

  // Not done after all: back on today's table.
  await page.getByRole('button', { name: /^Previous day/ }).click();
  await page.getByRole('button', { name: /^Previous day/ }).click();
  await page.getByRole('button', { name: /^Previous day/ }).click();
  await expect(heading(page)).toHaveText('Friday');
  await region('Done').getByRole('button', { name: 'Pay the water bill' }).click();
  await page.getByRole('button', { name: /^Clear mark/ }).click();
  await expect(page.getByText('“Pay the water bill” is back on Today')).toBeVisible();
  await page.getByRole('button', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('article', { name: /Pay the water bill/ })).toBeVisible();
});
