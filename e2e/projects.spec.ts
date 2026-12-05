import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { carryFrom } from './drag';
import { captureScreen } from './screenshot';

// Thursday 3 December 2026, so the tabs and dates are the same on every run.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

const TODAY = '2026-12-03';
const boxButton = (page: Page, count: number) =>
  page
    .getByRole('banner')
    .getByRole('button', { name: `Card box, ${String(count)} card${count === 1 ? '' : 's'}` });

/** Writes "Kitchen remodel" with two subtasks, dated today so it can be opened from Today. */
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
  await page.getByLabel('Date').fill(TODAY);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Kitchen remodel”')).toBeVisible();
  // The subtasks travel with the project: still one card in the box.
  await expect(boxButton(page, 1)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
}

test('a project’s subtasks are one-time cards that wait until scheduled (D-117)', async ({
  page,
}, testInfo) => {
  await fileProject(page);
  // Only the project is on Today; its subtasks are not scheduled yet.
  await expect(page.getByRole('button', { name: /^Done: / })).toHaveCount(1);

  await page.getByRole('button', { name: 'Edit Kitchen remodel' }).click();
  await expect(page.getByRole('button', { name: 'Open “Call plumber”' })).toBeVisible();
  await page.getByRole('button', { name: 'Open “Pick tiles”' }).click();

  // The subtask's own card: dated like any one-time card.
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Kitchen remodel: Pick tiles',
  );
  await expect(page.getByText('Part of Kitchen remodel')).toBeVisible();
  await page.getByLabel('Date').fill(TODAY);
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  // Back on the project: the line shows where its card is.
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
  await expect(page.getByRole('button', { name: 'Schedule “Pick tiles”, in Thursday' })).toHaveText(
    'Thu',
  );
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await captureScreen(page, testInfo, 'project-editor-subtasks');

  await page.getByRole('link', { name: 'Today' }).click();
  const tag = page.getByRole('button', { name: 'Open the project “Kitchen remodel”' });
  await expect(tag).toBeVisible();
  await captureScreen(page, testInfo, 'today-subtask-card');

  // Done on Today ticks the line on the project.
  await page.getByRole('button', { name: 'Done: Kitchen remodel: Pick tiles' }).click();
  await expect(page.getByText('Done: “Kitchen remodel: Pick tiles”')).toBeVisible();
  await page.getByRole('button', { name: 'Edit Kitchen remodel' }).click();
  await expect(page.getByRole('checkbox', { name: 'Done: Pick tiles' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Done: Call plumber' })).not.toBeChecked();
});

test('the tag on a subtask card opens its project; deleting the project takes its subtasks', async ({
  page,
}) => {
  await fileProject(page);
  await page.getByRole('button', { name: 'Edit Kitchen remodel' }).click();
  await page.getByRole('button', { name: 'Open “Call plumber”' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Kitchen remodel: Call plumber',
  );
  await page.getByLabel('Date').fill(TODAY);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  // Save goes back to the project.
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
  await page.getByRole('link', { name: 'Today' }).click();

  await page.getByRole('button', { name: 'Open the project “Kitchen remodel”' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
  await page.getByRole('button', { name: 'Delete card' }).click();
  await expect(page.getByText('Deleted “Kitchen remodel”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByText('Nothing on today’s tab.')).toBeVisible();
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Card box, empty' }),
  ).toBeVisible();
});

test('the project card lists its subtasks: the box ticks one, the text opens it (6.2b)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Project' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Kitchen remodel');
  await page.getByRole('textbox', { name: 'Details' }).click();
  const subtasks = ['Pick tiles', 'Call plumber', 'Buy grout', 'Order sink', 'Paint walls'];
  await page.keyboard.type(`[] ${subtasks[0] ?? ''}`);
  for (const text of subtasks.slice(1)) {
    await page.keyboard.press('Enter');
    await page.keyboard.type(text);
  }
  await page.getByLabel('Date').fill(TODAY);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Kitchen remodel”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();

  const list = page.getByRole('list', { name: 'Subtasks' });
  await expect(list.getByRole('listitem')).toHaveCount(5);
  // The card grows to more slots, like a routine card, so every line shows (D-119).
  const slot = page.getByRole('list', { name: 'Today’s cards' }).getByRole('listitem').first();
  expect(Number(await slot.getAttribute('data-span'))).toBeGreaterThan(1);
  const scrolls = await list.evaluate((el) => el.scrollHeight > el.clientHeight + 1);
  expect(scrolls).toBe(false);

  // Reduced motion before ticking, so the screenshot shows where the line ends up, not
  // the line halfway through its slide.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await list.getByRole('checkbox', { name: 'Done: Pick tiles' }).click();
  await expect(list.getByRole('checkbox', { name: 'Done: Pick tiles' })).toBeChecked();
  // The ticked line moves below the open ones (D-120)…
  await expect(list.getByRole('listitem').last()).toHaveText('Pick tiles');
  await expect(list.getByRole('listitem').first()).toHaveText('Call plumber');
  // …and settles there: each line sits fully below the one before it.
  await expect
    .poll(() =>
      list
        .getByRole('listitem')
        .evaluateAll((items) =>
          items.every(
            (item, i) =>
              i === 0 ||
              item.getBoundingClientRect().top >=
                (items[i - 1]?.getBoundingClientRect().bottom ?? 0) - 0.5,
          ),
        ),
    )
    .toBe(true);
  await captureScreen(page, testInfo, 'today-project-card');

  await list.getByRole('button', { name: 'Open “Call plumber”' }).click();
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Kitchen remodel: Call plumber',
  );
  await page.getByRole('link', { name: 'Today' }).click();
  await page.getByRole('button', { name: 'Edit Kitchen remodel' }).click();
  await expect(page.getByRole('checkbox', { name: 'Done: Pick tiles' })).toBeChecked();
  await page.getByRole('link', { name: 'Today' }).click();

  // The left of the title still completes the project (the lines lie over the middle).
  await page
    .getByRole('button', { name: 'Done: Kitchen remodel' })
    .click({ position: { x: 16, y: 24 } });
  await expect(page.getByText('Done: “Kitchen remodel”')).toBeVisible();
});

test('a subtask is scheduled from its line: dragged onto a folder, or by its button (6.3a)', async ({
  page,
}, testInfo) => {
  await fileProject(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const list = page.getByRole('list', { name: 'Subtasks' });

  // Hold the line's text and drop it on Saturday.
  const { menu, drop } = await carryFrom(
    page,
    list.getByRole('button', { name: 'Open “Pick tiles”' }),
    'Saturday',
  );
  await expect(menu.getByRole('heading', { name: 'Schedule “Pick tiles”' })).toBeVisible();
  await captureScreen(page, testInfo, 'today-subtask-drag');
  await drop();
  await expect(page.getByText('Scheduled “Pick tiles” → Saturday')).toBeVisible();
  await expect(list.getByRole('button', { name: 'Schedule “Pick tiles”, in Saturday' })).toHaveText(
    'Sat',
  );
  // Dragging didn't open the card.
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeVisible();

  // The button: schedule "Call plumber" for today. Its card joins the table.
  // A tap just after a drop is ignored (useDragClickGuard): try until the menu opens.
  const dialog = page.getByRole('dialog', { name: 'Schedule “Call plumber”' });
  await expect(async () => {
    await list.getByRole('button', { name: 'Schedule “Call plumber”' }).click();
    await expect(dialog).toBeVisible({ timeout: 300 });
  }).toPass();
  await expect(dialog.getByRole('button', { name: 'Back to the project' })).toHaveCount(0);
  await expect(page.getByText('Scheduled “Pick tiles” → Saturday')).toHaveCount(0);
  await captureScreen(page, testInfo, 'today-subtask-schedule-menu');
  await dialog.getByRole('button', { name: 'File in Thursday' }).click();
  await expect(page.getByText('Scheduled “Call plumber” → Today')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Done: Kitchen remodel: Call plumber' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByText('Scheduled “Call plumber” → Today')).toHaveCount(0);
  await captureScreen(page, testInfo, 'today-subtask-scheduled');

  // Back to the project: it leaves Today again.
  await list.getByRole('button', { name: /^Schedule “Call plumber”, in / }).click();
  await page.getByRole('button', { name: 'Back to the project' }).click();
  await expect(page.getByText('“Call plumber” is back with the project')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Done: Kitchen remodel: Call plumber' }),
  ).toHaveCount(0);
});

test('subtasks are scheduled while the project is being written (6.3b, D-121)', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: 'Project' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Kitchen remodel');
  await page.getByRole('textbox', { name: 'Details' }).click();
  await page.keyboard.type('[] Pick tiles');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Call plumber');
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // Hold "Call plumber"'s schedule button and drop it on the Saturday tab beside the card.
  const handle = page.getByRole('button', { name: 'Schedule “Call plumber”' });
  const target = page
    .getByRole('group', { name: 'File in a tab' })
    .getByRole('button', { name: 'File in Saturday' });
  await target.scrollIntoViewIfNeeded();
  await handle.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  if (!from) throw new Error('no handle');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 10, {
    steps: 4,
  });
  const to = await target.boundingBox();
  if (!to) throw new Error('no tab');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  await captureScreen(page, testInfo, 'editor-subtask-drag', false);
  await page.mouse.up();
  await expect(page.getByText('Scheduled “Call plumber” → Saturday')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Schedule “Call plumber”, in Saturday' }),
  ).toHaveText('Sat');

  // The tap alternative: "Pick tiles" for today.
  const pickTiles = page.getByRole('dialog', { name: 'Schedule “Pick tiles”' });
  await expect(async () => {
    await page.getByRole('button', { name: 'Schedule “Pick tiles”' }).click();
    await expect(pickTiles).toBeVisible({ timeout: 300 });
  }).toPass();
  await pickTiles.getByRole('button', { name: 'File in Thursday' }).click();
  await expect(page.getByText('Scheduled “Pick tiles” → Today')).toBeVisible();
  // Still writing the project, as before.
  await expect(page.getByRole('textbox', { name: 'Title' })).toHaveValue('Kitchen remodel');
  await expect(page.getByText('Goes in Someday unless you pick a date or a tab.')).toBeVisible();
  await page
    .getByRole('status')
    .filter({ hasText: 'Scheduled “Pick tiles”' })
    .getByRole('button', { name: 'Dismiss' })
    .click();
  await expect(page.getByText(/^Scheduled “/)).toHaveCount(0);
  await captureScreen(page, testInfo, 'editor-subtasks-scheduled');

  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Kitchen remodel”')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  // The project is in Someday; its subtask for today is on the table, tagged.
  await expect(
    page.getByRole('button', { name: 'Done: Kitchen remodel: Pick tiles' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Done: Kitchen remodel', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Open the project “Kitchen remodel”' }).click();
  await expect(
    page.getByRole('button', { name: 'Schedule “Call plumber”, in Saturday' }),
  ).toBeVisible();
  await expect(page.getByLabel('Date')).toHaveValue('');
});
