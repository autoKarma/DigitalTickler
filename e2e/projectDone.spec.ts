import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

/** Files "Kitchen remodel" with two subtasks for today, and goes to Today. */
async function fileProject(page: Page) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Project' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Kitchen remodel');
  await page.getByRole('textbox', { name: 'Details' }).click();
  await page.keyboard.type('[] Pick tiles');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Call plumber');
  await page.getByLabel('Date').fill('2026-12-03');
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Kitchen remodel”')).toBeVisible();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
}

const cardOnToday = (page: Page) =>
  page.getByRole('list', { name: 'Today’s cards' }).getByRole('article');

test('ticking the last subtask celebrates, then the project is archived (WL 8.6)', async ({
  page,
}, testInfo) => {
  await fileProject(page);
  await cardOnToday(page).getByRole('checkbox', { name: 'Done: Pick tiles' }).click();
  await expect(page.getByText('Congratulations!')).toHaveCount(0);
  await cardOnToday(page).getByRole('checkbox', { name: 'Done: Call plumber' }).click();

  // Confetti and a congratulations cover the screen for a moment.
  const cheer = page.getByRole('status').filter({ hasText: 'Congratulations!' });
  await expect(cheer).toContainText('“Kitchen remodel” is done.');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.waitForTimeout(400);
  await captureScreen(page, testInfo, 'project-done-celebration', false);

  // Then the question comes up by itself.
  const question = page.getByRole('dialog', { name: '“Kitchen remodel” is done' });
  await expect(question).toBeVisible({ timeout: 4000 });
  await expect(page.locator('canvas')).toHaveCount(0);
  await captureScreen(page, testInfo, 'project-done-question');
  await question.getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByText('Archived “Kitchen remodel”')).toBeVisible();
  await expect(cardOnToday(page)).toHaveCount(0);

  // It's behind the Archive tab.
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  await page
    .getByRole('dialog', { name: 'Card box' })
    .getByRole('button', { name: 'Archive', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Archive' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Kitchen remodel' })).toBeVisible();
});

test('completing the whole project from its title celebrates too; Do it again reschedules it (D-128)', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fileProject(page);
  await cardOnToday(page).getByRole('checkbox', { name: 'Done: Pick tiles' }).click();
  // The left of the title (the lines lie over the middle of the card).
  await page
    .getByRole('button', { name: 'Done: Kitchen remodel' })
    .click({ position: { x: 16, y: 24 } });

  // With reduced motion: the congratulations, no confetti. A tap skips ahead.
  await page.getByRole('button', { name: /Congratulations!/ }).click();
  await expect(page.locator('canvas')).toHaveCount(0);
  const question = page.getByRole('dialog', { name: '“Kitchen remodel” is done' });
  await question.getByRole('button', { name: 'Do it again…' }).click();
  const menu = page.getByRole('dialog', { name: 'Do “Kitchen remodel” again in…' });
  await expect(menu).toBeVisible();
  await captureScreen(page, testInfo, 'project-done-again-menu');
  await menu.getByRole('button', { name: /Next week/ }).click();
  await expect(page.getByText('“Kitchen remodel” is in Next week, to do again')).toBeVisible();
  // Off today's done pile: it's to do again.
  await expect(page.getByRole('button', { name: /done: show what’s finished today/ })).toHaveCount(
    0,
  );

  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  await page
    .getByRole('dialog', { name: 'Card box' })
    .getByRole('button', { name: 'Next week', exact: true })
    .click();
  await expect(page.getByRole('checkbox', { name: 'Done: Pick tiles' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Done: Call plumber' })).not.toBeChecked();
});
