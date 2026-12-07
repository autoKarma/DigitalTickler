import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function openBox(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Card box' });
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await page
        .getByRole('banner')
        .getByRole('button', { name: /^Card box/ })
        .click();
    }
    await expect(dialog).toBeVisible({ timeout: 500 });
  }).toPass();
  return dialog.getByRole('group', { name: 'Card box' });
}

async function switchTo(page: Page, layout: RegExp) {
  await page.getByRole('link', { name: 'Settings' }).click();
  const section = page.getByRole('region', { name: 'Card box layout' });
  await section.getByRole('radio', { name: layout }).click();
  return page.getByRole('dialog', { name: /^Switch to/ });
}

test('switch the card box layout in Settings, with a preview and Undo (part 10.3)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);

  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Renew the passport');
  await page
    .getByRole('group', { name: 'Quick file' })
    .getByRole('button', { name: 'Next week' })
    .click();
  await expect(page.getByText('Filed “Renew the passport”')).toBeVisible();

  // Days + Seasons → Daily / Weekly / Monthly: Next week becomes Weekly.
  let sheet = await switchTo(page, /^Daily \/ Weekly/);
  await expect(sheet).toContainText('1 card moves:');
  await expect(sheet.getByText('Next week → Weekly (1)')).toBeVisible();
  await sheet.getByText('Next week → Weekly (1)').click();
  await expect(sheet.getByText('Renew the passport')).toBeVisible();
  await captureScreen(page, testInfo, 'settings-layout-preview');
  await sheet.getByRole('button', { name: 'Switch to Daily / Weekly / Monthly' }).click();
  await expect(page.getByText('Switched to Daily / Weekly / Monthly')).toBeVisible();

  let box = await openBox(page);
  await expect(box.getByRole('button', { name: /^Weekly/ })).toBeVisible();
  await box.getByRole('button', { name: /^Weekly/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Weekly' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Renew the passport' })).toBeVisible();

  // A Weekly card with no set day, then on to Classic: it repeats on Saturdays.
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Water the plants');
  await page
    .getByRole('group', { name: 'Quick file' })
    .getByRole('button', { name: 'Weekly' })
    .click();
  await expect(page.getByText('Filed “Water the plants”')).toBeVisible();
  sheet = await switchTo(page, /^Classic/);
  await expect(sheet.getByText('Weekly → Weekly on Sat (1)')).toBeVisible();
  await captureScreen(page, testInfo, 'settings-layout-preview-classic');
  await sheet.getByRole('button', { name: 'Switch to Classic tickler' }).click();
  await expect(page.getByText('Switched to Classic tickler')).toBeVisible();
  box = await openBox(page);
  await expect(box.getByRole('button')).toHaveCount(45);
  await page.keyboard.press('Escape');

  // Undo goes back to Daily / Weekly / Monthly.
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Card box layout' })
      .getByRole('radio', { name: /^Daily \/ Weekly/ }),
  ).toBeChecked();
  await captureScreen(page, testInfo, 'settings-layout');
});
