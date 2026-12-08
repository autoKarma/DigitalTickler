import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Accessibility (11.3, D-181): no WCAG 2.2 AA problems axe can find on any screen or
// dialog, and the main journeys work with the keyboard alone.

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** Fails with axe's own summary of each problem, so the report says what to fix. */
async function expectNoViolations(page: Page, screen: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const problems = violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
  expect(problems, `accessibility problems on ${screen}`).toEqual([]);
}

async function addCard(page: Page, type: string, title: string, date?: string) {
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('radio', { name: type }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill(title);
  if (date !== undefined) await page.getByLabel('Date').fill(date);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
}

test('every screen and dialog passes an automated accessibility check', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expectNoViolations(page, 'the welcome screen');
  await finishFirstRun(page);
  await addCard(page, 'Daily', 'Make the bed');
  await addCard(page, 'One-time', 'Pay rent', '2026-12-03');
  await addCard(page, 'Project', 'Paint the shed', '2026-12-03');
  await addCard(page, 'Idea', 'Learn pottery', '2026-12-20');

  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expectNoViolations(page, 'Today');
  await page.getByRole('button', { name: 'Skip: Pay rent' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoViolations(page, 'the folder menu');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Card box/ })
    .click();
  await expect(page.getByRole('dialog', { name: 'Card box' })).toBeVisible();
  await expectNoViolations(page, 'the card box');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Card box' })).toBeHidden();

  for (const [screen, hash] of [
    ['a folder', '#/box/nextWeek'],
    ['the new card editor', '#/new'],
    ['Cards/Zones', '#/cards'],
    ['Cards', '#/cards/all'],
    ['Zones', '#/zones'],
    ['Settings', '#/settings'],
    ['the weekly review', '#/review'],
    ['catch-up', '#/catch-up'],
  ] as const) {
    await page.goto(`/${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoViolations(page, screen);
  }
  await page.goto('/#/cards/all');
  await page.getByRole('list', { name: 'Cards' }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
  await expectNoViolations(page, 'the card editor');
});

test('with the keyboard alone: skip, complete, file, open the card box and edit', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await finishFirstRun(page);
  for (const title of ['Pay rent', 'Call mom', 'Buy stamps', 'Water plants']) {
    await addCard(page, 'One-time', title, '2026-12-03');
  }
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  const today = page.getByRole('list', { name: 'Today’s cards' });

  // The folder menu takes focus and keeps Tab inside; Escape gives focus back to Skip.
  const skip = page.getByRole('button', { name: 'Skip: Pay rent' });
  await skip.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('dialog');
  await expect(menu).toBeFocused();
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press('Tab');
    expect(await menu.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  }
  await captureScreen(page, testInfo, 'a11y-folder-menu-keyboard', false);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(skip).toBeFocused();

  // Done: the card leaves, and focus goes to Done on the next card (the one before, if it
  // was the last). Cards due the same day can be in any order, so read it first.
  const titles = await today.getByRole('heading', { level: 3 }).allInnerTexts();
  const at = titles.indexOf('Pay rent');
  const next = titles.at(at + 1) ?? titles.at(at - 1) ?? '';
  await page.getByRole('button', { name: 'Done: Pay rent' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: `Done: ${next}` })).toBeFocused();
  // The message is read out from the always-there status region.
  await expect(page.getByRole('status').filter({ hasText: 'Pay rent' })).toBeVisible();

  // Skip to a folder: focus goes to Skip on the next card.
  const left = await today.getByRole('heading', { level: 3 }).allInnerTexts();
  const skipped = left[0] ?? '';
  const after = left[1] ?? '';
  await page.getByRole('button', { name: `Skip: ${skipped}` }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'File in Next week' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText(`Skipped “${skipped}” → Next week`)).toBeVisible();
  await expect(page.getByRole('button', { name: `Skip: ${after}` })).toBeFocused();

  // The card box takes focus; Escape gives it back to its button.
  const boxButton = page.getByRole('banner').getByRole('button', { name: /^Card box/ });
  await boxButton.focus();
  await page.keyboard.press('Enter');
  const box = page.getByRole('dialog', { name: 'Card box' });
  await expect(box).toBeVisible();
  await expect.poll(() => box.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(box).toBeHidden();
  await expect(boxButton).toBeFocused();

  // A new screen: focus starts at its heading.
  await page.getByRole('button', { name: `Edit ${after}` }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Edit card' })).toBeFocused();
});
