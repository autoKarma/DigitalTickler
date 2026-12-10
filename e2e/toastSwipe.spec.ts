import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishFirstRun } from './firstRun';

// Swipe a toast away (13.2, D-196). Thursday 3 December 2026.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

/** One-time cards for today, filed with the editor, then Today. */
async function start(page: Page, titles: string[]) {
  await page.goto('/');
  await finishFirstRun(page);
  await page.getByRole('link', { name: 'New card' }).click();
  for (const title of titles) {
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    await page.getByLabel('Date').fill('2026-12-03');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.locator('[data-swipe]')).toHaveCount(0, { timeout: 10_000 });
}

/** Finishes the card and returns its toast, once it has slid in. */
async function finish(page: Page, title: string) {
  await page.getByRole('button', { name: `Done: ${title}` }).click();
  const toast = page.locator('[data-swipe]').filter({ hasText: `Done: “${title}”` });
  await expect(toast).toBeVisible();
  await page.waitForTimeout(400);
  return toast;
}

async function doneToast(page: Page) {
  await start(page, ['Call mom']);
  return finish(page, 'Call mom');
}

/**
 * Swipes `dx` px sideways from `from` (the toast's message by default): a finger on a phone
 * (touch events), the mouse on a desktop. `slow` moves in small steps with pauses.
 */
async function swipe(page: Page, from: Locator, dx: number, slow = false) {
  const box = await from.boundingBox();
  if (!box) throw new Error('nothing to swipe');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const steps = slow ? 12 : 6;
  if (test.info().project.name === 'phone') {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', tx: number) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: tx, y }],
      });
    await touch('touchStart', x);
    for (let i = 1; i <= steps; i += 1) {
      await touch('touchMove', x + (dx * i) / steps);
      await page.waitForTimeout(slow ? 60 : 16);
    }
    await touch('touchEnd', x + dx);
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= steps; i += 1) {
      await page.mouse.move(x + (dx * i) / steps, y);
      await page.waitForTimeout(slow ? 60 : 16);
    }
    await page.mouse.up();
  }
}

const pile = (page: Page) => page.getByRole('region', { name: 'Done today' });

test('swipe a toast away, either way', async ({ page }) => {
  await start(page, ['Call mom', 'Pay rent']);
  let toast = await finish(page, 'Call mom');
  await swipe(page, toast.getByText('Done: “Call mom”'), -160);
  await expect(toast).toBeHidden();
  await expect(pile(page).getByText('1 done')).toBeVisible();

  toast = await finish(page, 'Pay rent');
  await swipe(page, toast.getByText('Done: “Pay rent”'), 160);
  await expect(toast).toBeHidden();
  await expect(pile(page).getByText('2 done')).toBeVisible();
});

test('a short, slow swipe springs back, and the toast stays', async ({ page }) => {
  const toast = await doneToast(page);
  await swipe(page, toast.getByText('Done: “Call mom”'), 30, true);
  await page.waitForTimeout(400);
  await expect(toast).toBeVisible();
  const box = await toast.boundingBox();
  // Back in the middle of the screen.
  const middle = (page.viewportSize()?.width ?? 0) / 2;
  expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - middle)).toBeLessThan(4);
});

test('a swipe that starts on Undo closes the toast without undoing', async ({ page }) => {
  const toast = await doneToast(page);
  await swipe(page, toast.getByRole('button', { name: 'Undo' }), 160);
  await expect(toast).toBeHidden();
  await expect(pile(page).getByText('1 done')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Done: Call mom' })).toHaveCount(0);
});

test('Undo and the ✕ still work with a tap', async ({ page }) => {
  let toast = await doneToast(page);
  await toast.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Done: Call mom' })).toBeVisible();
  await page.getByRole('button', { name: 'Done: Call mom' }).click();
  toast = page.locator('[data-swipe]').filter({ hasText: 'Done: “Call mom”' });
  await toast.getByRole('button', { name: 'Dismiss' }).click();
  await expect(toast).toBeHidden();
});

test('with reduced motion, a swipe closes the toast at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const toast = await doneToast(page);
  await swipe(page, toast.getByText('Done: “Call mom”'), -160);
  await expect(toast).toBeHidden();
  await expect(pile(page).getByText('1 done')).toBeVisible();
});
