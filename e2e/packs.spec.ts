import { expect, test } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Starter packs (part 11.5, D-187).

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
});

test('the first run offers the packs: add the evening routine, then go to Today', async ({
  page,
}, testInfo) => {
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Want a head start?' })).toBeVisible();
  await captureScreen(page, testInfo, 'first-run-head-start');
  await page.getByRole('button', { name: 'Look inside “Evening wind-down”' }).click();
  await page
    .getByRole('dialog', { name: 'Evening wind-down' })
    .getByRole('button', { name: 'Add 4' })
    .click();
  await expect(page.getByText('Added “Evening wind-down”')).toBeVisible();
  await page.getByRole('button', { name: 'Go to Today' }).click();
  const table = page.getByRole('list', { name: 'Today’s cards' });
  await expect(table.getByText('Evening', { exact: true })).toBeVisible();
  await expect(table.getByText('Lights out on time')).toBeVisible();
});

test.describe('from Settings', () => {
  test.beforeEach(async ({ page }) => {
    await finishFirstRun(page);
    await page.getByRole('link', { name: 'Settings' }).click();
  });

  test('add the morning routine from Settings: it lies in Morning on Today', async ({
    page,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Look inside “Up and dressed”' }).click();
    const dialog = page.getByRole('dialog', { name: 'Up and dressed' });
    await dialog.getByRole('checkbox', { name: 'Eat breakfast' }).uncheck();
    await captureScreen(page, testInfo, 'pack-morning', false);
    await dialog.getByRole('button', { name: 'Add 4' }).click();
    await expect(page.getByText('Added “Up and dressed”')).toBeVisible();

    await page.getByRole('link', { name: 'Today' }).click();
    const table = page.getByRole('list', { name: 'Today’s cards' });
    await expect(table.getByText('Morning', { exact: true })).toBeVisible();
    await expect(table.getByText('Make the bed')).toBeVisible();
    await expect(table.getByText('Eat breakfast')).toHaveCount(0);
  });

  test('the week plan: pick days and meals, or skip the meals', async ({ page }, testInfo) => {
    await page.getByRole('button', { name: 'Look inside “Basic week plan”' }).click();
    const dialog = page.getByRole('dialog', { name: 'Basic week plan' });
    await dialog.getByRole('combobox', { name: 'Day for Laundry' }).selectOption('Tuesday');
    await captureScreen(page, testInfo, 'pack-week', false);
    await dialog.getByRole('checkbox', { name: 'Add a meal plan to “Plan meals”' }).uncheck();
    await expect(dialog.getByRole('combobox', { name: 'Monday' })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Add 5' }).click();
    await expect(page.getByText('Added “Basic week plan”')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();

    await page.getByRole('link', { name: 'Cards/Zones' }).click();
    await expect(page.getByText('Laundry')).toHaveCount(0);
  });

  test('room lists become zones, ready to make cards from', async ({ page }) => {
    await page.getByRole('button', { name: 'Look inside “Room lists”' }).click();
    await page
      .getByRole('dialog', { name: 'Room lists' })
      .getByRole('button', { name: /^Add \d+$/ })
      .click();
    await expect(page.getByText('Added “Room lists”')).toBeVisible();
    await page.getByRole('link', { name: 'Cards/Zones' }).click();
    await page.getByRole('link', { name: /^Zones/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Kitchen/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Living room/ })).toBeVisible();
  });
});
