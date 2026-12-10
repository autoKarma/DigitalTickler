import { expect, test } from '@playwright/test';
import { openBigBox } from './bigBox';
import { finishFirstRun } from './firstRun';

// Performance (11.2, D-180): with about 1,000 cards and a year of history, the app opens
// and its main screens appear quickly. Budgets are for a desktop CPU and loose on purpose:
// a test machine is noisy; the aim is to catch something going slow, not to time exactly.
// The timings are in the report's annotations. To see a slow phone, slow the CPU down:
// PERF_CPU=4 npm run test:e2e -- e2e/performance.spec.ts --project=phone (budgets scale).

// The real date, not Playwright's fixed clock: a fixed clock also holds the page's
// animations back, which makes every screen look slow.
const now = new Date();
const TODAY = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  .map((n) => String(n).padStart(2, '0'))
  .join('-');

/** How many times slower than this machine's CPU the page runs (PERF_CPU). */
const SLOWDOWN = Number(process.env.PERF_CPU ?? '1');
/** A budget in milliseconds, scaled by the slowdown. */
const within = (ms: number) => ms * SLOWDOWN;

/** How long `action` takes until `ready` resolves, in milliseconds. */
async function timed(action: () => Promise<unknown>, ready: () => Promise<unknown>) {
  const start = Date.now();
  await action();
  await ready();
  return Date.now() - start;
}

function note(name: string, ms: number) {
  test.info().annotations.push({ type: 'timing', description: `${name}: ${String(ms)} ms` });
}

test('with 1,000 cards, the app opens and its screens appear quickly', async ({
  page,
}, testInfo) => {
  test.slow();
  await openBigBox(page, testInfo, TODAY);
  if (SLOWDOWN > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN });
  }

  // Opening the app (from cache, as an installed app does) until Today's cards show.
  const open = await timed(
    () => page.goto('/', { waitUntil: 'commit' }),
    () =>
      expect(
        page.getByRole('list', { name: 'Today’s cards' }).getByRole('article').first(),
      ).toBeVisible(),
  );
  note('open to Today', open);
  expect(open).toBeLessThan(within(1500));

  const box = await timed(
    () =>
      page
        .getByRole('banner')
        .getByRole('button', { name: /^Card box/ })
        .click(),
    () => expect(page.getByRole('dialog', { name: 'Card box' })).toBeVisible(),
  );
  note('card box', box);
  expect(box).toBeLessThan(within(1000));

  const folder = await timed(
    () =>
      page
        .getByRole('dialog', { name: 'Card box' })
        .getByRole('button', { name: 'Next month', exact: true })
        .click(),
    () =>
      expect(
        page
          .getByRole('list', { name: /^Cards behind/ })
          .getByRole('article')
          .first(),
      ).toBeVisible(),
  );
  note('folder (Next month)', folder);
  expect(folder).toBeLessThan(within(1500));

  const cards = await timed(
    async () => {
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'Cards/Zones' })
        .click();
      await page.getByRole('link', { name: 'Cards Every card, to find and change' }).click();
    },
    () => expect(page.getByRole('list', { name: 'Cards' }).getByRole('link').first()).toBeVisible(),
  );
  note('Cards list', cards);
  expect(cards).toBeLessThan(within(1500));

  const search = await timed(
    () => page.getByRole('searchbox').fill('Card 999'),
    () => expect(page.getByRole('list', { name: 'Cards' }).getByRole('link')).toHaveCount(1),
  );
  note('search', search);
  expect(search).toBeLessThan(within(1000));

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  // A one-time card ("Card N"): skipping one opens the folders.
  const title = await page
    .getByRole('list', { name: 'Today’s cards' })
    .getByRole('heading', { name: /^Card \d+$/ })
    .first()
    .innerText();
  const skip = await timed(
    async () => {
      await page.getByRole('button', { name: `Skip: ${title}`, exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'File in Next week' }).click();
    },
    () => expect(page.getByText(`Skipped “${title}” → Next week`)).toBeVisible(),
  );
  note('skip a card to Next week', skip);
  expect(skip).toBeLessThan(within(1000));
});

// Typing in a long checklist (13.3): each keystroke used to size every line again, which
// forced a layout of the page per line, so typing slowed down line by line.
test('typing in a long checklist stays quick', async ({ page }) => {
  await page.goto('/');
  await finishFirstRun(page);
  if (SLOWDOWN > 1) {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWDOWN });
  }
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Groceries');
  await page.getByRole('textbox', { name: 'Details' }).click();
  await page.keyboard.type('- ');
  for (let i = 1; i <= 11; i += 1) {
    await page.keyboard.insertText(`Item ${String(i)}`);
    await page.keyboard.press('Enter');
  }
  // How long each keystroke keeps the page busy, typing on the 12th line.
  await page.evaluate(() => {
    const w = window as unknown as { keystrokes: number[] };
    w.keystrokes = [];
    document.addEventListener(
      'keydown',
      () => {
        const start = performance.now();
        setTimeout(() => w.keystrokes.push(performance.now() - start), 0);
      },
      true,
    );
  });
  await page.keyboard.type('Item twelve', { delay: 20 });
  await expect(page.getByRole('textbox', { name: 'Checklist item' }).last()).toHaveValue(
    'Item twelve',
  );
  const times = await page.evaluate(
    () => (window as unknown as { keystrokes: number[] }).keystrokes,
  );
  const average = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
  note('keystroke on the 12th checklist line', average);
  expect(average).toBeLessThan(within(60));
});
