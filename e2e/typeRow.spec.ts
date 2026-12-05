import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Part 7.5 (D-138, D-161): the card types take one row in the card editor on a phone.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

const typeButtons = (page: Page) =>
  page.getByRole('radiogroup', { name: 'Card type' }).getByRole('radio');

async function tops(buttons: Locator): Promise<number[]> {
  const boxes = await Promise.all((await buttons.all()).map((b) => b.boundingBox()));
  return boxes.map((box) => Math.round(box?.y ?? -1));
}

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function addType(page: Page, name: string) {
  await page.getByRole('link', { name: 'Settings' }).click();
  const types = page.getByRole('region', { name: 'Card types' });
  await types.getByRole('button', { name: '+ Add a card type' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('textbox', { name: 'Name' }).fill(name);
  await sheet.getByRole('combobox', { name: 'Works like' }).selectOption('One-time');
  await sheet.getByRole('radio', { name: 'Seafoam' }).check();
  await sheet.getByRole('button', { name: 'Add type' }).click();
  await expect(sheet).toBeHidden();
}

test('the five types and the Color swatch share one row on a phone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout');
  await page.getByRole('link', { name: 'New card' }).click();
  const buttons = typeButtons(page);
  await expect(buttons).toHaveCount(5);
  const rows = new Set(await tops(buttons));
  expect(rows.size).toBe(1);
  const color = page.getByRole('button', { name: /^Color:/ });
  expect(Math.round((await color.boundingBox())?.y ?? -1)).toBe([...rows][0]);
  // Too narrow for the names: a letter each, the name still read out.
  await expect(buttons.nth(1)).toHaveText(/R/);
  await expect(buttons.nth(1)).toHaveAccessibleName('Recurring');
  await expect(
    page.getByRole('radiogroup', { name: 'Card type' }).getByText('R', { exact: true }),
  ).toBeVisible();
  expect(await sideways(page)).toBe(0);
  // The File bar floats at the bottom: scroll to the end so the types show above it.
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await captureScreen(page, testInfo, 'card-editor-type-row', false);

  // Picking a type by its letter still works, and the card says which one it is.
  await buttons.nth(3).click();
  await expect(buttons.nth(3)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('article').getByText('Idea')).toBeVisible();
});

test('custom types start a second row on a phone', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone layout');
  await addType(page, 'Pets');
  await page.getByRole('link', { name: 'New card' }).click();
  const buttons = typeButtons(page);
  await expect(buttons).toHaveCount(6);
  const y = await tops(buttons);
  expect(new Set(y.slice(0, 5)).size).toBe(1);
  expect(y[5]).toBeGreaterThan(y[0] ?? 0);
  await expect(buttons.nth(4)).toHaveText(/Pr/);
  await expect(buttons.nth(5)).toHaveText(/Pe/);
  expect(await sideways(page)).toBe(0);
  // The File bar floats at the bottom: scroll to the end so the types show above it.
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await captureScreen(page, testInfo, 'card-editor-type-rows', false);
  await buttons.nth(5).click();
  await expect(page.getByRole('article').getByText('Pets')).toBeVisible();
});

test('on a wide screen the types keep their full names', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop layout');
  await page.getByRole('link', { name: 'New card' }).click();
  const group = page.getByRole('radiogroup', { name: 'Card type' });
  for (const name of ['Daily', 'Recurring', 'One-time', 'Idea', 'Project']) {
    await expect(group.getByText(name, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: /^Color:/ })).toContainText('Color');
  expect(await sideways(page)).toBe(0);
});
