import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Day one is Thursday 3 December 2026; then Friday goes by unmarked.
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
    expect([a?.x, a?.y, a?.height]).toEqual([b?.x, b?.y, b?.height]);
  }).toPass();
}

test('catch up a missed routine on one routine card, as on Today', async ({ page }, testInfo) => {
  await buildRoutine(page, 'Morning', ['Make bed', 'Stretch', 'Vitamins']);
  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Done: all of Morning' }).click();
  await expect(page.getByText('Done: all of “Morning”')).toBeVisible();

  // Saturday: Friday went by unmarked.
  await page.clock.setFixedTime(new Date('2026-12-05T08:00:00'));
  await page.reload();
  const banner = page.getByRole('region', { name: 'Catch up' });
  await expect(banner).toContainText('3 cards from past days aren’t marked.');
  await banner.getByRole('link').click();

  const friday = page.getByRole('region', { name: /^Yesterday/ });
  const card = friday.getByRole('article', { name: 'Morning' });
  await expect(card.getByRole('listitem')).toHaveCount(3);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settled(card);
  await captureScreen(page, testInfo, 'catch-up-routine');

  await card.getByRole('button', { name: 'Skip: Stretch' }).click();
  await expect(page.getByText('Skipped “Stretch” · Fri, Dec 4')).toBeVisible();
  await expect(card.getByRole('listitem')).toHaveCount(2);

  // The rest at once: catch-up is then all marked and goes back to Today.
  await card.getByRole('button', { name: 'Done: all of Morning' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Done: all of “Morning” · Fri, Dec 4')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Catch up' })).toHaveCount(0);

  // Friday counts on Saturday's routine card: Make bed 2/2, Stretch 1/2.
  const today = page.getByRole('list', { name: 'Today’s cards' }).getByRole('article', {
    name: 'Morning',
  });
  await expect(today.getByRole('button', { name: 'Done: Make bed' })).toContainText('2/2');
  await expect(today.getByRole('button', { name: 'Done: Stretch' })).toContainText('1/2');
});
