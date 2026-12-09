import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { plainPath } from './files';
import { openHousehold } from './household';
import { captureScreen } from './screenshot';

// The regression journeys (part 11.6a, D-189): long walks across features and days, the
// way the app is used, rather than one feature at a time. Each one moves the clock on
// and reloads, as a person opening the app on a later day would.

const table = (page: Page) => page.getByRole('list', { name: 'Today’s cards' });
const onTable = (page: Page, title: string) => table(page).getByRole('article', { name: title });
const routineCard = onTable;
const catchUp = (page: Page) => page.getByRole('region', { name: 'Catch up' });
const review = (page: Page) => page.getByRole('region', { name: 'Weekly review' });

async function openOn(page: Page, when: string) {
  await page.clock.setFixedTime(new Date(when));
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

async function addCard(page: Page, type: 'Daily' | 'One-time', title: string, date?: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
  await page.getByRole('radio', { name: type }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  if (date) await page.getByLabel('Date').fill(date);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

/** Exports a backup from Settings and returns its path. */
async function exportBackup(page: Page, path: string) {
  await page.getByRole('link', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data' }).click();
  await (await download).saveAs(path);
  await page.getByRole('link', { name: 'Today' }).click();
}

test('🧭 a new household’s first week: head start, Today, catch-up, weekly review, a new phone', async ({
  page,
  browser,
}, testInfo) => {
  test.slow();
  await page.clock.setFixedTime(new Date('2026-12-03T07:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  // Thursday: start, take the morning routine, and write two cards of their own.
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Look inside “Up and dressed”' }).click();
  const pack = page.getByRole('dialog', { name: 'Up and dressed' });
  await pack.getByRole('checkbox', { name: 'Eat breakfast' }).uncheck();
  await pack.getByRole('button', { name: 'Add 4' }).click();
  await expect(page.getByText('Added “Up and dressed”')).toBeVisible();
  await page.getByRole('button', { name: 'Go to Today' }).click();
  await addCard(page, 'Daily', 'Water the plants');
  await addCard(page, 'One-time', 'Call the dentist', '2026-12-03');
  const up = routineCard(page, 'Up and dressed');
  await expect(table(page).getByText('Morning', { exact: true })).toBeVisible();
  await expect(up.getByRole('listitem')).toHaveCount(4);
  await captureScreen(page, testInfo, 'journey-first-day');

  // Work the day: tick two of the routine, finish it; one card done, the call put off.
  await up.getByRole('button', { name: 'Done: Make the bed' }).click();
  await up.getByRole('button', { name: 'Skip: Get up before everyone else' }).click();
  await expect(up.getByRole('listitem')).toHaveCount(2);
  await up.getByRole('button', { name: 'Done: all of Up and dressed' }).click();
  await expect(page.getByText('Done: all of “Up and dressed”')).toBeVisible();
  await page.getByRole('button', { name: 'Done: Water the plants' }).click();
  await expect(page.getByText('Done: “Water the plants”')).toBeVisible();
  await page.getByRole('button', { name: 'Skip: Call the dentist' }).click();
  await page
    .getByRole('dialog', { name: 'Skip “Call the dentist” to…' })
    .getByRole('button', { name: 'File in Next week' })
    .click();
  await expect(page.getByText('Skipped “Call the dentist” → Next week')).toBeVisible();
  await expect(page.getByText('All done for today.')).toBeVisible();

  // Friday: the daily cards are back; nothing from Thursday is left to mark.
  await openOn(page, '2026-12-04T07:30:00');
  await expect(catchUp(page)).toHaveCount(0);
  await expect(routineCard(page, 'Up and dressed').getByRole('listitem')).toHaveCount(4);
  await expect(onTable(page, 'Water the plants')).toBeVisible();
  await expect(onTable(page, 'Call the dentist')).toHaveCount(0);
  // Friday goes by without the app.

  // Saturday: catch up on Friday — the plants were watered, the routine was not done.
  await openOn(page, '2026-12-05T08:00:00');
  await expect(catchUp(page)).toContainText('5 cards from past days aren’t marked.');
  await catchUp(page).getByRole('link', { name: 'Catch up' }).click();
  const friday = page.getByRole('region', { name: 'Yesterday · Friday, December 4' });
  await friday.getByRole('button', { name: 'Done: Water the plants' }).click();
  await expect(page.getByText('Done: “Water the plants” · Fri, Dec 4')).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('Unmarked days left blank')).toBeVisible();
  await expect(catchUp(page)).toHaveCount(0);
  const strip = onTable(page, 'Water the plants').getByRole('img', { name: /this month$/ });
  await expect(strip).toHaveAccessibleName('2 done, 0 skipped, this month');

  // Sunday: the weekly review offers the call put off on Thursday.
  await openOn(page, '2026-12-06T09:00:00');
  await expect(review(page)).toContainText('Weekly review: 1 card to look over.');
  await review(page).getByRole('link', { name: 'Review' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Weekly review' })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Next week' })
      .getByRole('button', { name: /Call the dentist/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Finish review' }).click();
  const done = page.getByRole('region', { name: 'Review done' });
  await expect(done.getByText('1 card got a skip:')).toBeVisible();
  await done.getByRole('link', { name: 'Back to Today' }).click();
  await expect(review(page)).toHaveCount(0);

  // A new phone: export here, restore there from the welcome screen.
  const path = plainPath(testInfo, 'first-week.json');
  await exportBackup(page, path);
  const backup = JSON.parse(await readFile(path, 'utf8')) as { data: { meta: unknown } };
  expect(backup.data.meta).toEqual({ lastOpened: '2026-12-06', reviewDoneOn: '2026-12-06' });

  const phone = await browser.newContext(testInfo.project.use);
  const next = await phone.newPage();
  await next.clock.setFixedTime(new Date('2026-12-06T18:00:00'));
  await next.goto('/');
  await expect(next.getByRole('button', { name: 'Restore from a backup…' })).toBeVisible();
  await next.getByLabel('Backup file').setInputFiles(path);
  await expect(next.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(next.getByText('Restored 6 cards from the Dec 6, 2026 backup.')).toBeVisible();
  // The same table, the same history, and the review already done.
  await expect(routineCard(next, 'Up and dressed').getByRole('listitem')).toHaveCount(4);
  await expect(
    onTable(next, 'Water the plants').getByRole('img', { name: /this month$/ }),
  ).toHaveAccessibleName('2 done, 0 skipped, this month');
  await expect(review(next)).toHaveCount(0);
  await phone.close();
});

test('a lived-in household: work a Monday, make a zone’s cards, and carry on into Wednesday', async ({
  page,
}, testInfo) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHousehold(page, testInfo);
  await page.getByRole('button', { name: 'Dismiss' }).click();

  // Monday morning: the routine, the week's laundry, an overdue bill and today's call.
  await expect(page.getByText('Monday, December 7')).toBeVisible();
  for (const title of ['Up and dressed', 'Water the plants', 'Laundry', 'Call the dentist']) {
    await expect(onTable(page, title)).toBeVisible();
  }
  await expect(onTable(page, 'Pay the water bill').getByText('Due Fri, Dec 4')).toBeVisible();
  await expect(catchUp(page)).toContainText('1 card from past days isn’t marked.');
  await captureScreen(page, testInfo, 'journey-household');

  await page.getByRole('button', { name: 'Done: Pay the water bill' }).click();
  await expect(page.getByText('Done: “Pay the water bill”')).toBeVisible();
  await expect(catchUp(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Done: all of Up and dressed' }).click();
  await expect(page.getByText('Done: all of “Up and dressed”')).toBeVisible();
  await page.getByRole('button', { name: 'Done: Laundry' }).click();
  await expect(page.getByText('Done: “Laundry”')).toBeVisible();
  await page.getByRole('button', { name: 'Skip: Call the dentist' }).click();
  const skip = page.getByRole('dialog', { name: 'Skip “Call the dentist” to…' });
  await skip.getByRole('button', { name: 'Pick a date…' }).click();
  await skip.getByLabel('Date').fill('2026-12-09');
  await skip.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Skipped “Call the dentist” → Wed, Dec 9')).toBeVisible();

  // The kitchen's list becomes cards: the daily and weekly ones start today.
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Cards/Zones' })
    .click();
  await page.getByRole('link', { name: 'Zones Lists of tasks for one area or group' }).click();
  await page.getByRole('link', { name: /Kitchen\s*3 tasks, no cards yet/ }).click();
  await page.getByRole('button', { name: 'Create 3 cards' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'New cards for Kitchen' }),
  ).toBeVisible();
  // A weekly card would start on Saturday; the floor gets done on Wednesdays instead.
  await page.getByRole('button', { name: /^“Mop the floor”.*choose a folder$/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'File in Wednesday' }).click();
  await page.getByRole('button', { name: 'File 3 cards' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Filed 3 cards for “Kitchen”' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(onTable(page, 'Wipe counters').getByText('Kitchen')).toBeVisible();
  await expect(onTable(page, 'Mop the floor')).toHaveCount(0);
  await page.getByRole('button', { name: 'Done: Water the plants' }).click();
  await page.getByRole('button', { name: 'Done: Wipe counters' }).click();
  await expect(page.getByText('Done: “Wipe counters”')).toBeVisible();
  // The dog walk is left unmarked tonight.

  // Tuesday: Monday's walk is offered; leave it blank.
  await openOn(page, '2026-12-08T07:30:00');
  await expect(catchUp(page)).toContainText('1 card from past days isn’t marked.');
  await catchUp(page).getByRole('button', { name: 'Leave blank' }).click();
  await expect(catchUp(page)).toHaveCount(0);
  for (const title of ['Up and dressed', 'Water the plants', 'Walk the dog', 'Wipe counters']) {
    await expect(onTable(page, title)).toBeVisible();
  }
  for (const title of ['Laundry', 'Mop the floor', 'Call the dentist', 'Pay the water bill']) {
    await expect(onTable(page, title)).toHaveCount(0);
  }
  await expect(
    onTable(page, 'Walk the dog').getByRole('img', { name: /this month$/ }),
  ).toHaveAccessibleName('6 done, 0 skipped, this month');

  // Wednesday: the call put off on Monday is back, and the floor's first Wednesday.
  await openOn(page, '2026-12-09T07:30:00');
  await expect(onTable(page, 'Call the dentist')).toBeVisible();
  await expect(onTable(page, 'Mop the floor').getByText('Kitchen')).toBeVisible();
  await page.getByRole('button', { name: 'Done: Call the dentist' }).click();
  await expect(page.getByText('Done: “Call the dentist”')).toBeVisible();
});

test('the household’s box: switch to Daily / Weekly / Monthly and back, and the cards follow', async ({
  page,
}, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHousehold(page, testInfo);
  const openTab = async (name: RegExp) => {
    const dialog = page.getByRole('dialog', { name: 'Card box' });
    await expect(async () => {
      if (!(await dialog.isVisible())) {
        await page
          .getByRole('banner')
          .getByRole('button', { name: /^Card box/ })
          .click();
      }
      await expect(dialog).toBeVisible({ timeout: 500 });
    }).toPass();
    await dialog.getByRole('group', { name: 'Card box' }).getByRole('button', { name }).click();
  };
  const switchTo = async (layout: RegExp, button: string) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    await page
      .getByRole('region', { name: 'Card box layout' })
      .getByRole('radio', { name: layout })
      .click();
    await page
      .getByRole('dialog', { name: /^Switch to/ })
      .getByRole('button', { name: button })
      .click();
    await expect(page.getByText(button.replace('Switch', 'Switched'))).toBeVisible();
  };

  await openTab(/^Next week/);
  await expect(page.getByRole('article', { name: 'Return library books' })).toBeVisible();

  await switchTo(/^Daily \/ Weekly/, 'Switch to Daily / Weekly / Monthly');
  await openTab(/^Weekly/);
  await expect(page.getByRole('heading', { level: 1, name: 'Weekly' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Return library books' })).toBeVisible();
  await captureScreen(page, testInfo, 'journey-household-weekly');

  // Back to Days + Seasons: the card waits in Next week again, and Today is as it was.
  await switchTo(/^Days \+ Seasons/, 'Switch to Days + Seasons');
  await openTab(/^Next week/);
  await expect(page.getByRole('article', { name: 'Return library books' })).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  for (const title of ['Up and dressed', 'Laundry', 'Call the dentist', 'Walk the dog']) {
    await expect(onTable(page, title)).toBeVisible();
  }
});
