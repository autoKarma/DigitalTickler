import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, then the next day, so the run is the same every time.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
});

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

/** Waits until the element has stopped moving. */
async function settled(locator: Locator) {
  await expect(async () => {
    const a = await locator.boundingBox();
    await locator.page().waitForTimeout(150);
    const b = await locator.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  await locator.page().waitForTimeout(300);
}

const routine = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Today’s cards' }).getByRole('article', { name });

test('routine metrics: numbers per item, a shaded square per day, and a stack in the pile', async ({
  page,
}, testInfo) => {
  await buildRoutine(page, 'Morning', ['Make bed', 'Stretch', 'Vitamins']);
  await page.getByRole('link', { name: 'Today' }).click();
  const card = routine(page, 'Morning');
  await card.getByRole('button', { name: 'Done: Make bed' }).click();
  await card.getByRole('button', { name: 'Done: Stretch' }).click();
  await card.getByRole('button', { name: 'Skip: Vitamins' }).click();
  await expect(card).toHaveCount(0);

  // The finished routine: a pink card with a white card per item, in each pile.
  const done = page.getByRole('region', { name: 'Done today' });
  await expect(done.getByRole('img', { name: 'Morning, with 2 more cards' })).toBeVisible();
  const skipped = page.getByRole('region', { name: 'Skipped today' });
  await expect(skipped.getByRole('img', { name: 'Morning, with 1 more card' })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Dismiss' }).last().click();
  await expect(page.getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await settled(done);
  // Each pile keeps its own stack once the cards have landed.
  await expect(done.getByRole('img', { name: 'Morning, with 2 more cards' })).toBeVisible();
  await expect(skipped.getByRole('img', { name: 'Morning, with 1 more card' })).toBeVisible();
  await captureScreen(page, testInfo, 'today-routine-pile');

  // The next day: yesterday counts.
  await page.clock.setFixedTime(new Date('2026-12-04T09:00:00'));
  await page.reload();
  const next = routine(page, 'Morning');
  await expect(next.getByRole('button', { name: 'Done: Make bed' })).toContainText('1/1');
  await expect(next.getByRole('button', { name: 'Done: Vitamins' })).toContainText('0/1');
  const strip = next.getByRole('img', { name: /done, .* skipped, this month/ });
  await expect(strip).toHaveAccessibleName('2 done, 1 skipped, this month');
  await expect(strip).toContainText('2/3');

  await next.getByRole('button', { name: 'Done: Make bed' }).click();
  await expect(strip).toContainText('3/4');
  const states = strip.locator('[data-state]');
  await expect(states).toHaveCount(2);
  await expect(states.nth(0)).toHaveAttribute('data-state', 'partial');
  await expect(states.nth(1)).toHaveAttribute('data-open', 'true');
  await captureScreen(page, testInfo, 'today-routine-metrics');
});
