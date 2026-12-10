import { expect, test, type Locator, type Page } from '@playwright/test';
import { openHousehold } from './household';

// Scrolling Today over a routine (13.4, D-199): a swipe or the mouse wheel over a routine's
// items scrolls the page when the list has nothing to scroll itself. It used to keep every
// swipe (`overscroll-behavior: contain`), so a screen full of routines hardly scrolled.

/** Scrolls up by 200 px from the middle of `over`: a finger on a phone, the wheel on desktop. */
async function scrollOver(page: Page, over: Locator) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const box = await over.boundingBox();
  if (!box) throw new Error('nothing to scroll over');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (test.info().project.name === 'phone') {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i += 1) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y - i * 20 }],
      });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 200);
  }
}

const scrolled = (page: Page) => page.evaluate(() => window.scrollY);

test('scrolling over a routine’s items scrolls Today', async ({ page }, testInfo) => {
  await openHousehold(page, testInfo);
  // Room below the table, as a box with more cards on Today would have, so the page scrolls.
  await page.addStyleTag({ content: 'main { padding-bottom: 150vh !important; }' });
  const routine = page.locator('[data-routine]').first();
  const items = routine.getByRole('list');
  await expect(items.getByRole('listitem')).toHaveCount(3);
  // The list fits: it has nothing to scroll by itself.
  expect(await items.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);

  await scrollOver(page, items);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(100);

  // As over any other card.
  await scrollOver(page, page.getByRole('article', { name: /Laundry/ }));
  await expect.poll(() => scrolled(page)).toBeGreaterThan(100);
});
