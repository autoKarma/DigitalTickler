import { expect, test, type Page } from '@playwright/test';
import { carryFrom, carryTo } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** Files a card from the editor: an idea or a project goes to Someday. */
async function fileCard(page: Page, title: string, type: 'Idea' | 'Project' | 'One-time') {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('radio', { name: type }).click();
  if (type === 'One-time') await page.getByLabel('Date').fill('2026-12-05');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
}

async function openBox(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Card box' });
  // A tap right after letting go of a dragged card is ignored on purpose (D-083): tap again.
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

async function openFolder(page: Page, name: string) {
  const box = await openBox(page);
  await box.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

const folderCards = (page: Page) =>
  page.getByRole('list', { name: /^Cards behind/ }).getByRole('article');

test('the card box blows up with tabs big enough to tap, and opens a folder (part 6.4)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Learn pottery', 'Idea');

  const box = await openBox(page);
  const tabs = box.getByRole('button');
  await expect(tabs).toHaveCount(16);
  // Measured once the box has finished growing out of the corner.
  await expect(async () => {
    for (const tab of await tabs.all()) {
      const rect = await tab.boundingBox();
      expect(rect?.height).toBeGreaterThanOrEqual(43.5);
      expect(rect?.width).toBeGreaterThanOrEqual(72);
    }
  }).toPass();
  // Only the folder's name, no card counts.
  await expect(box.getByRole('button', { name: 'Someday', exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'card-box-open');

  await box.getByRole('button', { name: 'Someday', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Someday' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Card box' })).toHaveCount(0);
  await expect(folderCards(page)).toHaveCount(1);

  // Today's own tab opens Today.
  await (await openBox(page)).getByRole('button', { name: 'Thursday', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
});

test('a card is completed from Someday: it lands on today’s done pile (part 6.4)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Learn pottery', 'Idea');
  await fileCard(page, 'Clean out the garage', 'Project');

  await openFolder(page, 'Someday');
  await expect(folderCards(page)).toHaveCount(2);
  await captureScreen(page, testInfo, 'folder-someday');

  await page.getByRole('button', { name: 'Done: Learn pottery' }).click();
  await expect(page.getByText('Done: “Learn pottery”')).toBeVisible();
  await expect(folderCards(page)).toHaveCount(1);

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: '1 done: show what’s finished today' }).click();
  const sheet = page.getByRole('dialog', { name: 'Finished today' });
  await sheet.getByRole('button', { name: 'Put “Learn pottery” back in Someday' }).click();
  await expect(page.getByText('Back in Someday: “Learn pottery”')).toBeVisible();
  await openFolder(page, 'Someday');
  await expect(folderCards(page)).toHaveCount(2);
});

test('a card is moved from a folder to another, and the list view is remembered (part 6.4)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Pick up the cake', 'One-time');

  await openFolder(page, 'Saturday');
  await page.getByRole('button', { name: 'Move: Pick up the cake' }).click();
  const menu = page.getByRole('dialog', { name: 'Move “Pick up the cake” to…' });
  await menu.getByRole('button', { name: /Next week/ }).click();
  await expect(page.getByText('Moved “Pick up the cake” → Next week')).toBeVisible();
  await expect(page.getByText('No cards behind Saturday.')).toBeVisible();

  await openFolder(page, 'Next week');
  await page
    .getByRole('group', { name: 'Show cards as' })
    .getByRole('button', { name: 'List' })
    .click();
  await expect(page.getByRole('link', { name: /Pick up the cake/ })).toBeVisible();
  await captureScreen(page, testInfo, 'folder-list');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Next week' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Pick up the cake/ })).toBeVisible();
  await page.getByRole('link', { name: /Pick up the cake/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
});

test('a card is dragged from a folder onto another folder in the slide-out menu (D-126)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Learn pottery', 'Idea');
  await fileCard(page, 'Clean out the garage', 'Project');

  await openFolder(page, 'Someday');
  const { menu, drop } = await carryTo(page, 'Learn pottery', 'Next month');
  await expect(menu.getByRole('heading', { name: 'Move “Learn pottery” to…' })).toBeVisible();
  // This folder isn't offered: the card is already in it.
  await expect(menu.getByRole('button', { name: 'File in Someday' })).toHaveCount(0);
  await captureScreen(page, testInfo, 'folder-drag', false);
  await drop();

  await expect(page.getByText('Moved “Learn pottery” → Next month')).toBeVisible();
  await expect(folderCards(page)).toHaveCount(1);
  await openFolder(page, 'Next month');
  await expect(folderCards(page)).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Learn pottery' })).toBeVisible();
});

test('a row of the compact list is dragged onto another folder too (D-127)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Learn pottery', 'Idea');
  await fileCard(page, 'Clean out the garage', 'Project');

  await openFolder(page, 'Someday');
  await page
    .getByRole('group', { name: 'Show cards as' })
    .getByRole('button', { name: 'List' })
    .click();
  const row = page.getByRole('link', { name: /Learn pottery/ });
  const { drop } = await carryFrom(page, row, 'Next week');
  await captureScreen(page, testInfo, 'folder-list-drag', false);
  await drop();

  await expect(page.getByText('Moved “Learn pottery” → Next week')).toBeVisible();
  // Letting go doesn't open the card.
  await expect(page.getByRole('heading', { level: 1, name: 'Someday' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Learn pottery/ })).toHaveCount(0);
  // A tap still opens it, once the moment after letting go has passed.
  const editor = page.getByRole('heading', { level: 1, name: 'Edit card' });
  await expect(async () => {
    if (!(await editor.isVisible())) {
      await page.getByRole('link', { name: /Clean out the garage/ }).click();
    }
    await expect(editor).toBeVisible({ timeout: 500 });
  }).toPass();
});
