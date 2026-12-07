import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

async function openEditor(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
}

const card = (page: Page) => page.getByRole('main').getByRole('article');

test('create a daily card with notes and a checklist, using Tab to reach File', async ({
  page,
}, testInfo) => {
  await openEditor(page);
  const title = page.getByRole('textbox', { name: 'Title' });
  await expect(title).toBeFocused();
  await expect(card(page)).toHaveAttribute('data-category', 'oneTime');
  await expect(page.getByRole('radio', { name: 'One-time' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await captureScreen(page, testInfo, 'card-editor-new');

  await title.fill('Make bed');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('textbox', { name: 'Details' })).toBeFocused();
  await page.keyboard.type('Smooth the sheets');
  await page.keyboard.press('Enter');
  await page.keyboard.type('[] Fluff pillows');
  await expect(page.getByRole('textbox', { name: 'Checklist item' })).toHaveValue('Fluff pillows');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Straighten blanket');
  await expect(page.getByRole('textbox', { name: 'Checklist item' })).toHaveCount(2);

  await page.getByRole('radio', { name: 'Daily' }).click();
  await expect(card(page)).toHaveAttribute('data-category', 'daily');
  // Skip the color fade so the screenshot shows the final color.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-daily');

  await page.getByRole('textbox', { name: 'Checklist item' }).last().focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'File', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('status').filter({ hasText: 'Filed “Make bed”' })).toBeVisible();
  // A fresh card of the same type is ready (WL 7.9).
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('');
  await expect(page.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Card box, 1 card' }),
  ).toBeVisible();
});

test('File says what is missing', async ({ page }, testInfo) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByRole('alert').getByRole('listitem')).toHaveText([
    'Give the card a title first.',
    'Choose a date or a tab to file it in.',
  ]);
  await expect(page.getByRole('textbox', { name: 'Title' })).toBeFocused();

  await page.getByRole('textbox', { name: 'Title' }).fill('Call the dentist');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose a date or a tab to file it in.');
  await captureScreen(page, testInfo, 'card-editor-missing');

  await page.getByRole('radio', { name: 'Recurring' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Choose how often it repeats.');
});

test('an unfinished card is kept, even after a reload', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Plan the garden');
  await page.getByRole('radio', { name: 'Idea' }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Plan the garden');

  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Plan the garden');
  await expect(card(page)).toHaveAttribute('data-category', 'idea');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Plan the garden”')).toBeVisible();
});

test('the File bar is on screen and nothing scrolls sideways', async ({ page }) => {
  await openEditor(page);
  const bar = await page.getByRole('button', { name: 'File', exact: true }).boundingBox();
  const viewport = page.viewportSize();
  expect(bar).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (bar && viewport) expect(bar.y + bar.height).toBeLessThanOrEqual(viewport.height);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('the "Filed" toast never covers File, so cards can be filed one after another', async ({
  page,
}) => {
  await openEditor(page);
  await page.getByRole('radio', { name: 'Daily' }).click();
  const file = page.getByRole('button', { name: 'File', exact: true });
  for (const title of ['Make the bed', 'Water plants', 'Stretch']) {
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    // A real click: it fails if anything lies on top of File.
    await file.click({ timeout: 3000 });
    const toast = page.getByRole('status').filter({ hasText: `Filed “${title}”` });
    await expect(toast).toBeVisible();
    // Once the toast has slid in, it and File don't overlap.
    await expect
      .poll(async () => {
        const [t, f] = [await toast.boundingBox(), await file.boundingBox()];
        if (!t || !f) return 'missing';
        const overlap =
          t.x < f.x + f.width &&
          f.x < t.x + t.width &&
          t.y < f.y + f.height &&
          f.y < t.y + t.height;
        return overlap ? 'overlaps' : 'clear';
      })
      .toBe('clear');
  }
});

test('a project card can be filed without subtasks; it goes to Someday', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Clean out the garage');
  await page.getByRole('radio', { name: 'Project' }).click();
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Clean out the garage”')).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Card box, 1 card' }).click();
  const box = page
    .getByRole('dialog', { name: 'Card box' })
    .getByRole('group', { name: 'Card box' });
  await expect(box.locator('[data-category="project"]')).toHaveCount(1);
});

test('select a card’s whole text, notes and checklist together (D-178)', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Pack for the trip');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Before Friday:');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Checklist' }).click();
  await page.keyboard.type('Passports');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Chargers');
  await captureScreen(page, testInfo, 'card-editor-select-text-button', false);

  await page.getByRole('button', { name: 'Select text' }).click();
  const sheet = page.getByRole('dialog', { name: 'Select text' });
  const block = sheet.getByRole('document', { name: 'Card text' });
  await expect(block).toHaveText('Pack for the trip\n\nBefore Friday:\n☐ Passports\n☐ Chargers');
  await sheet.getByRole('button', { name: 'Select all' }).click();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(
    'Pack for the trip\n\nBefore Friday:\n☐ Passports\n☐ Chargers',
  );
  await captureScreen(page, testInfo, 'card-editor-select-text', false);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toBeHidden();
});
