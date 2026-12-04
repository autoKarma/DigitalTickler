import { expect, test } from '@playwright/test';
import { captureScreen } from './screenshot';

test('the app loads without errors and opens on the first-run chooser', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');

  await expect(page).toHaveTitle('Digital Tickler');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
  ).toBeVisible();
  await captureScreen(page, testInfo, 'home');
  expect(errors).toEqual([]);
});

test('the page fits the screen without sideways scrolling', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
