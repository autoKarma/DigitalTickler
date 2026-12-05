import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

async function noSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

test('first run: choose a layout, then land on Today, and stay there after a reload', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: /Days \+ Seasons/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: /Classic tickler/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: /Daily \/ Weekly \/ Monthly/ })).toBeDisabled();
  await noSidewaysScroll(page);
  await captureScreen(page, testInfo, 'first-run');

  await finishFirstRun(page);
  await expect(page.getByRole('banner').getByRole('button', { name: /^Card box/ })).toBeVisible();
  await noSidewaysScroll(page);
  await captureScreen(page, testInfo, 'today');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Welcome to Digital Tickler')).toHaveCount(0);
});

test('the top bar reaches every screen', async ({ page }, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  const nav = page.getByRole('navigation', { name: 'Main' });
  // The box appears without its grow animation, for the screenshot.
  await page.emulateMedia({ reducedMotion: 'reduce' });

  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  // The box blows up front and center (part 6.4) and shows the user's own dividers: the
  // day tabs, the future tabs and Archive.
  const box = page
    .getByRole('dialog', { name: 'Card box' })
    .getByRole('group', { name: 'Card box' });
  await expect(box.locator('[data-tab]')).toHaveCount(16);
  await expect(box.locator('[data-tab="archive"]')).toHaveCount(1);
  await noSidewaysScroll(page);
  await captureScreen(page, testInfo, 'card-box');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog', { name: 'Card box' })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Cards/Zones' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cards/Zones' })).toBeVisible();

  await nav.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await page.getByRole('link', { name: 'Style guide' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Style guide' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the app' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

  await nav.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
});
