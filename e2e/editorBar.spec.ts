import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// The row with File, the trash, Checklist and Select text never takes two lines (13.1, D-195).

async function newCardWithNotes(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Water the plants');
  await page.getByRole('textbox', { name: 'Details' }).fill('Ferns, the cactus and the big palm');
  await expect(page.getByRole('button', { name: 'Select text' })).toBeVisible();
}

/** The four buttons, as File, trash, Checklist and Select text, or the trash's edit name. */
function rowButtons(page: Page, file: 'File' | 'Save'): Locator[] {
  const main = page.getByRole('main');
  return [
    main.getByRole('button', { name: file, exact: true }),
    main.getByRole('button', { name: file === 'File' ? 'Discard card' : 'Delete card' }),
    main.getByRole('button', { name: 'Checklist' }),
    main.getByRole('button', { name: 'Select text' }),
  ];
}

async function expectOneRow(page: Page, file: 'File' | 'Save') {
  const boxes = await Promise.all(rowButtons(page, file).map((b) => b.boundingBox()));
  const tops = boxes.map((box) => {
    expect(box).not.toBeNull();
    return Math.round(box?.y ?? 0);
  });
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);
  // Inside the screen, without scrolling sideways.
  const width = page.viewportSize()?.width ?? 0;
  for (const box of boxes) expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
}

test('the new-card buttons fit on one line, with the Checklist label on a phone', async ({
  page,
}, testInfo) => {
  await newCardWithNotes(page);
  await expectOneRow(page, 'File');
  const checklist = page.getByRole('main').getByRole('button', { name: 'Checklist' });
  // The label shows: the button is wider than its icon.
  expect((await checklist.boundingBox())?.width).toBeGreaterThan(80);
  await captureScreen(page, testInfo, 'editor-bar-new');
});

test('editing a card keeps the buttons on one line', async ({ page }, testInfo) => {
  await newCardWithNotes(page);
  await page.getByRole('button', { name: 'Tomorrow' }).click();
  await expect(page.getByText('Filed “Water the plants”')).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expectOneRow(page, 'Save');
  await captureScreen(page, testInfo, 'editor-bar-edit');
});

test.describe('on a 320 px screen', () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test('Checklist shows only its icon, and the row stays on one line', async ({
    page,
  }, testInfo) => {
    await newCardWithNotes(page);
    await expectOneRow(page, 'File');
    // Only the icon: the label is hidden visually, so the button is a square tap target.
    const checklist = page.getByRole('main').getByRole('button', { name: 'Checklist' });
    expect((await checklist.boundingBox())?.width).toBeLessThanOrEqual(46);
    // Still named for screen readers, and it still works.
    await page.getByRole('button', { name: 'Checklist' }).click();
    await expect(page.getByRole('textbox', { name: 'Checklist item' })).toBeVisible();
    await captureScreen(page, testInfo, 'editor-bar-320');
  });
});
