import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function fileCard(
  page: Page,
  title: string,
  type: 'Idea' | 'One-time' | 'Recurring' | 'Daily',
  date?: string,
) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  await page.getByRole('radio', { name: type }).click();
  if (date !== undefined) await page.getByLabel('Date').fill(date);
  if (type === 'Recurring') {
    await page.getByRole('combobox', { name: 'Repeats' }).selectOption({ label: 'Weekly on Thu' });
  }
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
}

const rows = (page: Page) => page.getByRole('list', { name: 'Cards' }).getByRole('listitem');
const bar = (page: Page) => page.getByRole('toolbar', { name: 'Selected cards' });
const toast = (page: Page, text: string | RegExp) =>
  page.getByRole('status').filter({ hasText: text });

test('select cards, move them, change their type and delete them, with Undo (part 7.2b)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Call mom', 'One-time', '2026-12-03');
  await fileCard(page, 'Book flights', 'One-time', '2026-12-19');
  await fileCard(page, 'Learn pottery', 'Idea');
  await fileCard(page, 'Water plants', 'Recurring');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('link', { name: 'Cards', exact: true }).click();
  await expect(rows(page)).toHaveCount(4);

  // Select, then tick cards.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await expect(bar(page)).toContainText('Tap cards to select them');
  await page.getByRole('checkbox', { name: /Book flights/ }).check();
  await page.getByRole('checkbox', { name: /Learn pottery/ }).check();
  await page.getByRole('checkbox', { name: /Water plants/ }).check();
  await expect(bar(page)).toContainText('3 cards selected');
  await captureScreen(page, testInfo, 'cards-selecting');

  // Move: the repeating card isn't paused (Don't move); Undo puts the others back.
  await bar(page).getByRole('button', { name: 'Move' }).click();
  const menu = page.getByRole('dialog', { name: 'Move 3 cards to…' });
  await expect(menu).toBeVisible();
  await captureScreen(page, testInfo, 'cards-bulk-move', false);
  await menu.getByRole('button', { name: /Someday/ }).click();
  await page
    .getByRole('dialog', { name: 'Pause “Water plants”?' })
    .getByRole('button', { name: 'Don’t move' })
    .click();
  await expect(toast(page, 'Moved 2 cards to Someday.')).toContainText(
    '1 repeating card stays on its schedule.',
  );
  await expect(rows(page).filter({ hasText: 'Book flights' })).toContainText('Someday');
  await toast(page, 'Moved 2 cards').getByRole('button', { name: 'Undo' }).click();
  await expect(rows(page).filter({ hasText: 'Book flights' })).toContainText('Sat, Dec 19');

  // Change type to Recurring: one schedule, after the pop-up about the card that has one.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: /Call mom/ }).check();
  await page.getByRole('checkbox', { name: /Water plants/ }).check();
  await bar(page).getByRole('button', { name: 'Change type' }).click();
  await page
    .getByRole('dialog', { name: 'Change 2 cards to…' })
    .getByRole('radio', { name: 'Recurring' })
    .click();
  const often = page.getByRole('dialog', { name: 'How often should they repeat?' });
  await often.getByRole('combobox', { name: 'Repeats' }).selectOption({ label: 'Daily' });
  await often.getByRole('button', { name: 'Change type' }).click();
  const ask = page.getByRole('dialog', { name: '1 of these 2 cards already has a schedule' });
  await expect(ask).toContainText('The new schedule is “Daily”.');
  await captureScreen(page, testInfo, 'cards-schedule-conflict', false);
  await ask.getByRole('button', { name: /Keep theirs/ }).click();
  await expect(toast(page, 'Changed 1 card to Recurring.')).toBeVisible();
  await expect(rows(page).filter({ hasText: 'Call mom' })).toContainText('Today');

  // Delete, then Undo.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: 'Select all' }).click();
  await expect(bar(page)).toContainText('4 cards selected');
  await bar(page).getByRole('button', { name: 'Delete' }).click();
  await expect(toast(page, 'Deleted 4 cards.')).toBeVisible();
  await expect(page.getByText('No cards yet.')).toBeVisible();
  await toast(page, 'Deleted 4 cards.').getByRole('button', { name: 'Undo' }).click();
  await expect(rows(page)).toHaveCount(4);
});

test('move repeating cards to pause them; the tag shows it; Resume now brings one back (part 7.2c)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Stretch', 'Daily');
  await fileCard(page, 'Water plants', 'Recurring');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('link', { name: 'Cards', exact: true }).click();

  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('button', { name: 'Select all' }).click();
  await bar(page).getByRole('button', { name: 'Move' }).click();
  await page
    .getByRole('dialog', { name: 'Move 2 cards to…' })
    .getByRole('button', { name: /Someday/ })
    .click();
  const ask = page.getByRole('dialog', { name: 'Pause “Stretch”?' });
  await expect(ask).toContainText('until you move it to a day');
  await ask.getByRole('checkbox', { name: /Do this for the rest/ }).check();
  await captureScreen(page, testInfo, 'cards-pause-ask', false);
  await ask.getByRole('button', { name: 'Pause' }).click();
  await expect(toast(page, 'Paused 2 cards in Someday.')).toBeVisible();
  await expect(rows(page).filter({ hasText: 'Stretch' })).toContainText('Someday');
  await page.getByRole('button', { name: 'Grid' }).click();
  await expect(page.getByRole('article', { name: /Stretch/ }).getByText('Paused')).toBeAttached();
  await captureScreen(page, testInfo, 'cards-paused-grid');
  await page.getByRole('button', { name: 'List' }).click();
  await captureScreen(page, testInfo, 'cards-paused');

  // Paused: not on Today.
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Today’s cards' }).getByRole('article')).toHaveCount(
    0,
  );

  // Resume now, from the editor.
  await page.getByRole('link', { name: 'Cards', exact: true }).click();
  await rows(page).filter({ hasText: 'Stretch' }).getByRole('link').click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
  await captureScreen(page, testInfo, 'editor-paused');
  await page.getByRole('button', { name: 'Resume now' }).click();
  await expect(toast(page, '“Stretch” is back on its schedule')).toBeVisible();
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  await expect(
    page.getByRole('list', { name: 'Today’s cards' }).getByRole('article', { name: /Stretch/ }),
  ).toBeVisible();
});

test('give cards their own color, in bulk and in the editor; turn metrics off (part 7.2d)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await fileCard(page, 'Stretch', 'Daily');
  await fileCard(page, 'Call mom', 'One-time', '2026-12-03');
  await fileCard(page, 'Learn pottery', 'Idea');
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('link', { name: 'Cards', exact: true }).click();

  // Bulk: More → Color.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: /Stretch/ }).check();
  await page.getByRole('checkbox', { name: /Call mom/ }).check();
  await bar(page).getByRole('button', { name: 'More' }).click();
  await page
    .getByRole('dialog', { name: 'More for 2 cards' })
    .getByRole('button', { name: /Color/ })
    .click();
  const colors = page.getByRole('dialog', { name: 'Color for 2 cards' });
  await expect(colors.getByRole('radio')).toHaveCount(37);
  await captureScreen(page, testInfo, 'cards-bulk-color', false);
  await colors.getByRole('radio', { name: 'Seafoam' }).click();
  await expect(toast(page, 'Changed 2 cards to Seafoam.')).toBeVisible();
  await page.getByRole('button', { name: 'Grid' }).click();
  await expect(page.getByRole('article', { name: /Stretch/ })).toHaveCSS(
    'background-color',
    'rgb(205, 238, 226)',
  );
  await captureScreen(page, testInfo, 'cards-colored-grid');
  await page.getByRole('button', { name: 'List' }).click();

  // Bulk: More → Metrics → Off.
  await page.getByRole('button', { name: 'Select', exact: true }).click();
  await page.getByRole('checkbox', { name: /Stretch/ }).check();
  await bar(page).getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /Metrics/ }).click();
  const metrics = page.getByRole('dialog', { name: 'Metrics for 1 card' });
  await captureScreen(page, testInfo, 'cards-bulk-metrics', false);
  await metrics.getByRole('button', { name: /^Off/ }).click();
  await expect(toast(page, 'Turned metrics off for 1 card.')).toBeVisible();

  // The editor: a bold color, with white text.
  await rows(page).filter({ hasText: 'Learn pottery' }).getByRole('link').click();
  await page.getByRole('button', { name: /Color: Type’s color/ }).click();
  await page.getByRole('radio', { name: 'Indigo' }).check();
  await expect(page.getByRole('article', { name: /Learn pottery/ })).toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );
  await captureScreen(page, testInfo, 'editor-color');
  await page.getByRole('button', { name: 'Save' }).click();

  // Today: the colored card, without its metrics strip.
  await page.getByRole('link', { name: 'Today', exact: true }).click();
  const stretch = page
    .getByRole('list', { name: 'Today’s cards' })
    .getByRole('article', { name: /Stretch/ });
  await expect(stretch).toHaveCSS('background-color', 'rgb(205, 238, 226)');
  await captureScreen(page, testInfo, 'today-colored');
});
