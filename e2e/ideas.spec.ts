import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

const card = (page: Page) => page.getByRole('main').getByRole('article');
const boxButton = (page: Page, count: number) =>
  page
    .getByRole('banner')
    .getByRole('button', { name: `Card box, ${String(count)} card${count === 1 ? '' : 's'}` });

async function openEditor(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
}

/** Writes notes and a two-item checklist in the Details area. */
async function writeDetails(page: Page) {
  await page.getByRole('textbox', { name: 'Details' }).click();
  await page.keyboard.type('A class on Saturdays?');
  await page.keyboard.press('Enter');
  await page.keyboard.type('[] Find a studio');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Buy clay');
  await expect(page.getByRole('textbox', { name: 'Checklist item' })).toHaveCount(2);
}

test('an idea is yellow, has no metrics, and File puts it in Someday with no extra cards (WL 7.7.4)', async ({
  page,
}, testInfo) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Learn pottery');
  await page.getByRole('radio', { name: 'Idea' }).click();
  await expect(card(page)).toHaveAttribute('data-category', 'idea');
  await writeDetails(page);
  // No metrics strip: ideas have nothing to count.
  await expect(card(page).getByRole('button', { name: /metrics/i })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'card-editor-idea');

  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Learn pottery”')).toBeVisible();
  // A fresh idea is ready (WL 7.9), and only the one card was made: checklist items make no cards.
  await expect(page.getByRole('radio', { name: 'Idea' })).toHaveAttribute('aria-checked', 'true');
  await expect(boxButton(page, 1)).toBeVisible();
  await boxButton(page, 1).click();
  const box = page
    .getByRole('dialog', { name: 'Card box' })
    .getByRole('group', { name: 'Card box' });
  await expect(box.locator('[data-category="idea"]')).toHaveCount(1);
});

test('an idea on Today keeps its notes and checklist; tick items from the pencil', async ({
  page,
}) => {
  await openEditor(page);
  await page.getByRole('textbox', { name: 'Title' }).fill('Learn pottery');
  await page.getByRole('radio', { name: 'Idea' }).click();
  await writeDetails(page);
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Learn pottery”')).toBeVisible();

  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Edit Learn pottery' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Details' })).toHaveValue('A class on Saturdays?');
  await page.getByRole('checkbox', { name: 'Done: Find a studio' }).check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Edit Learn pottery' }).click();
  await expect(page.getByRole('checkbox', { name: 'Done: Find a studio' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Done: Buy clay' })).not.toBeChecked();
  await expect(boxButton(page, 1)).toBeVisible();
});
