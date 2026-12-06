import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026. The clock moves a day at a time.
async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Skips "Do taxes" from Today to the given day's folder. */
async function skipTo(page: Page, folder: string) {
  await page.getByRole('button', { name: 'Skip: Do taxes' }).click();
  const menu = page.getByRole('dialog', { name: 'Skip “Do taxes” to…' });
  await menu.getByRole('button', { name: `File in ${folder}` }).click();
  await expect(page.getByText(`Skipped “Do taxes” → ${folder}`)).toBeVisible();
}

const question = (page: Page) =>
  page.getByRole('dialog', { name: 'This task looks hard to start.' });

test('third skip → "hard to start" → break it into a series of tasks behind Next week', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Do taxes');
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Do taxes”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();

  // Two skips: no question yet.
  await skipTo(page, 'Friday');
  await expect(question(page)).toHaveCount(0);
  await openOn(page, '2026-12-04T10:00:00');
  await skipTo(page, 'Saturday');
  await expect(question(page)).toHaveCount(0);

  // The third skip asks.
  await openOn(page, '2026-12-05T10:00:00');
  await skipTo(page, 'Sunday');
  await expect(question(page)).toBeVisible();
  await expect(question(page).getByText('Want to break it into smaller tasks?')).toBeVisible();
  // Under the fake clock, Framer's fade-in starts a few seconds late: wait for it to finish.
  await expect(question(page).locator('..')).toHaveCSS('opacity', '1', { timeout: 10_000 });
  await captureScreen(page, testInfo, 'hard-to-start', false);

  // A series of tasks: type the steps, one card each, all behind Next week.
  await question(page).getByRole('button', { name: 'Yes, make it a series of tasks' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Break “Do taxes” into steps' }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'Steps' }).fill('Find the forms\nCall the accountant');
  await captureScreen(page, testInfo, 'hard-to-start-steps');
  await page.getByRole('button', { name: 'Make 2 cards' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByText('Made 2 cards in Next week')).toBeVisible();
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Card box, 2 cards' }),
  ).toBeVisible();
});

test('"Yes, make it a project" opens the card as a project', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Do taxes');
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Do taxes”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await skipTo(page, 'Friday');
  await openOn(page, '2026-12-04T10:00:00');
  await skipTo(page, 'Saturday');
  await openOn(page, '2026-12-05T10:00:00');
  await skipTo(page, 'Sunday');

  await question(page).getByRole('button', { name: 'Yes, make it a project' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Project' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved “Do taxes”')).toBeVisible();
});

test('the skips it asks after are set in Settings, and "Change" goes straight there (D-171)', async ({
  page,
}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'Settings' }).click();
  const nudges = page.getByRole('region', { name: 'Nudges' });
  await nudges.getByRole('button', { name: 'Fewer: Ask after' }).click();
  await expect(nudges.getByRole('group', { name: 'Ask after' })).toContainText('2 skips');

  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'One-time' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Do taxes');
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Do taxes”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await skipTo(page, 'Friday');
  await expect(question(page)).toHaveCount(0);
  await openOn(page, '2026-12-04T10:00:00');
  await skipTo(page, 'Saturday');
  await expect(question(page)).toContainText('Asked after 2 skips');

  await question(page).getByRole('link', { name: 'Change when this is asked' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nudges' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Nudges' })).toBeInViewport();
  await captureScreen(page, testInfo, 'settings-nudges', false);
});
