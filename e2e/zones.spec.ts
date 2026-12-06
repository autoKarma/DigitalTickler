import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Part 8.2 (D-163): a zone's page, saved as you go.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-06T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await finishFirstRun(page);
});

async function openZones(page: Page) {
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Cards/Zones' })
    .click();
  await page.getByRole('link', { name: /^Zones/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
}

const tasks = (page: Page) => page.getByRole('group', { name: 'Tasks' });
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('make a zone, type its tasks straight through, and find them after a reload', async ({
  page,
}, testInfo) => {
  await openZones(page);
  await page.getByRole('link', { name: '+ New zone' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New zone' })).toBeVisible();
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name).toBeFocused();
  await expect(tasks(page).getByRole('textbox', { name: 'New task' })).toBeDisabled();

  await name.fill('Kitchen');
  await expect(page).toHaveURL(/#\/zone\/(?!new)/);
  await page.keyboard.press('Enter');
  // One long list, typed straight through: Enter moves to the next empty line.
  await page.keyboard.type('Wipe counters');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Mop the floor');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Clean the fridge');
  await page.keyboard.press('Enter');
  await expect(tasks(page).getByRole('textbox', { name: 'New task' })).toBeFocused();

  await tasks(page)
    .getByRole('radiogroup', { name: 'How often: “Wipe counters”' })
    .getByRole('radio', { name: 'Daily' })
    .click();
  await tasks(page)
    .getByRole('radiogroup', { name: 'How often: “Clean the fridge”' })
    .getByRole('radio', { name: 'Monthly' })
    .click();
  await page.getByRole('button', { name: 'Color: No color' }).click();
  await page.getByRole('radio', { name: 'Seafoam' }).check();
  expect(await sideways(page)).toBe(0);
  await captureScreen(page, testInfo, 'zone-page');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Zone' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Kitchen');
  await expect(tasks(page).getByRole('textbox')).toHaveCount(4);
  await expect(tasks(page).getByRole('textbox', { name: 'Task 1' })).toHaveValue('Wipe counters');
  await expect(tasks(page).getByRole('textbox', { name: 'Task 3' })).toHaveValue(
    'Clean the fridge',
  );
  for (const [task, often] of [
    ['Wipe counters', 'Daily'],
    ['Mop the floor', 'Weekly'],
    ['Clean the fridge', 'Monthly'],
  ] as const) {
    await expect(
      tasks(page)
        .getByRole('radiogroup', { name: `How often: “${task}”` })
        .getByRole('radio', { name: often }),
    ).toHaveAttribute('aria-checked', 'true');
  }
  await expect(page.getByRole('button', { name: 'Color: Seafoam' })).toBeVisible();
  await expect(tasks(page).getByRole('img', { name: 'No card yet' })).toHaveCount(3);

  // Back on the list: the zone and its count.
  await page.getByRole('link', { name: 'Zones', exact: true }).click();
  await expect(page.getByRole('link', { name: /Kitchen\s*3 tasks, no cards yet/ })).toBeVisible();
  await captureScreen(page, testInfo, 'zones-list');
});

test('remove a task with Undo, and delete a zone with Undo', async ({ page }) => {
  await openZones(page);
  await page.getByRole('link', { name: '+ New zone' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Garage');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Sweep');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Sort tools');
  await page.keyboard.press('Enter');

  await tasks(page).getByRole('button', { name: 'Remove “Sweep”' }).click();
  await expect(tasks(page).getByRole('textbox', { name: 'Task 1' })).toHaveValue('Sort tools');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(tasks(page).getByRole('textbox', { name: 'Task 1' })).toHaveValue('Sweep');

  // Clearing a task's text removes it too.
  await tasks(page).getByRole('textbox', { name: 'Task 2' }).fill('');
  await tasks(page).getByRole('textbox', { name: 'Task 1' }).click();
  await expect(tasks(page).getByRole('textbox')).toHaveCount(2);

  await page.getByRole('button', { name: 'Delete zone' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
  await expect(page.getByText('No zones yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: /Garage\s*1 task, no cards yet/ })).toBeVisible();
});
