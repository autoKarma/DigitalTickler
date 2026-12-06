import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Part 8.1 (D-162): Cards/Zones opens two halves side by side; each leads to its own page.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
});

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const cardsHalf = (page: Page) =>
  page.getByRole('link', { name: 'Cards Every card, to find and change' });
const zonesHalf = (page: Page) =>
  page.getByRole('link', { name: 'Zones Lists of tasks for one area or group' });
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('Cards/Zones shows the two halves side by side, on a phone too', async ({
  page,
}, testInfo) => {
  await nav(page).getByRole('link', { name: 'Cards/Zones' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cards/Zones' })).toBeVisible();
  await expect(nav(page).getByRole('link', { name: 'Cards/Zones' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  const cards = await cardsHalf(page).boundingBox();
  const zones = await zonesHalf(page).boundingBox();
  if (!cards || !zones) throw new Error('no halves');
  // Side by side: same top, Zones to the right, each about half the width.
  expect(Math.round(zones.y)).toBe(Math.round(cards.y));
  expect(zones.x).toBeGreaterThan(cards.x + cards.width - 1);
  expect(Math.abs(zones.width - cards.width)).toBeLessThan(2);
  expect(await sideways(page)).toBe(0);
  // The top bar stays on one line, with the longer Cards/Zones label.
  const tops = await Promise.all(
    ['New card', 'Today', 'Cards/Zones', 'Settings'].map(async (name) =>
      Math.round((await nav(page).getByRole('link', { name }).boundingBox())?.y ?? -1),
    ),
  );
  expect(new Set(tops).size).toBe(1);
  // Let the cards settle into their groups before the picture is taken.
  await page.waitForTimeout(1500);
  await captureScreen(page, testInfo, 'cards-zones');
});

test('the Cards half opens the card list, with a way back', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await nav(page).getByRole('link', { name: 'Cards/Zones' }).click();
  await cardsHalf(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cards' })).toBeVisible();
  await expect(page).toHaveURL(/#\/cards\/all$/);
  await expect(nav(page).getByRole('link', { name: 'Cards/Zones' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Cards/Zones' }).last().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cards/Zones' })).toBeVisible();
});

test('the Zones half opens the zones, which start empty', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await nav(page).getByRole('link', { name: 'Cards/Zones' }).click();
  await zonesHalf(page).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
  await expect(page).toHaveURL(/#\/zones$/);
  await expect(page.getByText('No zones yet.')).toBeVisible();
  await expect(page.getByText(/A zone is a list of tasks for one area or group/)).toBeVisible();
  expect(await sideways(page)).toBe(0);
  await captureScreen(page, testInfo, 'zones-empty');
});
