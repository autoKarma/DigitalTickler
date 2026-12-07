import { expect, test, type Page } from '@playwright/test';
import { carryTo } from './drag';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

// Animation pass (11.1, D-179): the card lifts when picked up, slides into the folder it
// is dropped on, and the movements stay smooth on a slow phone.

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-03T10:00:00'));
});

async function startWith(page: Page, titles: string[]) {
  await page.goto('/');
  await finishFirstRun(page);
  for (const title of titles) {
    await page.getByRole('link', { name: 'New card' }).click();
    await page.getByRole('radio', { name: 'One-time' }).click();
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    await page.getByLabel('Date').fill('2026-12-03');
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText(`Filed “${title}”`)).toBeVisible();
  }
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}

test('a carried card lifts, then slides into the folder it is dropped on', async ({
  page,
}, testInfo) => {
  await startWith(page, ['Pay rent', 'Call mom']);
  const carry = await carryTo(page, 'Pay rent', 'Next week');
  await expect(page.locator('[data-motion-state="lifted"]')).toHaveCount(1);
  await captureScreen(page, testInfo, 'motion-carry', false);

  await carry.drop();
  // The menu stays open while the card slips behind the folder's tab…
  await page.waitForTimeout(80);
  await expect(carry.menu).toBeVisible();
  await captureScreen(page, testInfo, 'motion-file-into-folder', false);
  // …then closes, and the card is filed.
  await expect(carry.menu).toHaveCount(0);
  await expect(page.getByText('Skipped “Pay rent” → Next week')).toBeVisible();
  await expect(page.locator('[data-motion-state="lifted"]')).toHaveCount(0);
});

test('with reduced motion, a dropped card is filed at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWith(page, ['Pay rent']);
  const carry = await carryTo(page, 'Pay rent', 'Next week');
  await carry.drop();
  await expect(carry.menu).toHaveCount(0);
  await expect(page.getByText('Skipped “Pay rent” → Next week')).toBeVisible();
});

/** Starts recording frame times (requestAnimationFrame) in the page. */
async function recordFrames(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; recording_: boolean };
    w.frames_ = [];
    w.recording_ = true;
    const tick = (t: number) => {
      w.frames_.push(t);
      if (w.recording_) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

/** Stops recording; returns the gaps between frames, in milliseconds. */
async function stopFrames(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; recording_: boolean };
    w.recording_ = false;
    return w.frames_.slice(1).map((t, i) => t - (w.frames_[i] ?? t));
  });
}

test('lifting, filing and completing stay smooth on a slow phone (4× CPU)', async ({ page }) => {
  await startWith(page, ['Pay rent', 'Call mom', 'Buy stamps']);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

  await recordFrames(page);
  const carry = await carryTo(page, 'Pay rent', 'Next week');
  await carry.drop();
  await expect(page.getByText('Skipped “Pay rent” → Next week')).toBeVisible();
  // Tap Done once the menu has closed and the card has slid into its new place, as a
  // person would (a tap right after a drop is ignored).
  await expect(carry.menu).toHaveCount(0);
  const done = page.getByRole('button', { name: 'Done: Call mom' });
  await expect(async () => {
    const a = await done.boundingBox();
    await page.waitForTimeout(100);
    const b = await done.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  await done.click();
  await expect(page.getByRole('region', { name: 'Done today' })).toBeVisible();
  await page.waitForTimeout(400);
  const gaps = await stopFrames(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  // Tolerant thresholds: a test machine is noisier than a phone. The aim is to catch an
  // animation that lays out every frame or stalls, not to measure exact frame rates.
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? Infinity;
  const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? Infinity;
  test.info().annotations.push({
    type: 'frames',
    description: `${String(gaps.length)} frames, median ${median.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms`,
  });
  expect(gaps.length).toBeGreaterThan(30);
  expect(median).toBeLessThan(34); // about 30 fps or better
  expect(p95).toBeLessThan(100);
});
