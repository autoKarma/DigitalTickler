import { expect, test } from '@playwright/test';
import { finishFirstRun } from './firstRun';
import { captureScreen } from './screenshot';

test.describe('style guide', () => {
  test('renders every section without errors or sideways scrolling', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto('/#/styleguide');
    await expect(page.getByRole('heading', { level: 1, name: 'Style guide' })).toBeVisible();
    for (const name of [
      'Card colors',
      'Index cards',
      'Cards on the table',
      'Tab dividers',
      'Motion',
    ]) {
      await expect(page.getByRole('region', { name })).toBeVisible();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);

    await captureScreen(page, testInfo, 'styleguide');
    expect(errors).toEqual([]);
  });

  test('cards keep the 3×5 shape and their category colors', async ({ page }) => {
    await page.goto('/#/styleguide');
    const card = page
      .getByRole('region', { name: 'Index cards' })
      .getByRole('article', { name: 'Empty the dishwasher' });
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.width ?? 0) / (box?.height ?? 1)).toBeCloseTo(5 / 3, 1);
    await expect(card).toHaveCSS('background-color', 'rgb(249, 213, 223)');
  });

  test('handwritten card text uses the bundled font', async ({ page }, testInfo) => {
    await page.goto('/#/styleguide');
    await page.getByRole('switch', { name: 'Handwritten card text' }).check();
    const title = page.getByRole('heading', { name: 'Empty the dishwasher' }).first();
    await expect(title).toHaveCSS('font-family', /Patrick Hand/);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('16px "Patrick Hand"'))).toBe(true);
    await captureScreen(page, testInfo, 'styleguide-handwritten');
  });

  test('motion demo: lift, file and miniaturize', async ({ page }, testInfo) => {
    await page.goto('/#/styleguide');
    const motion = page.getByRole('region', { name: 'Motion' });
    await motion.scrollIntoViewIfNeeded();

    await motion.getByRole('button', { name: 'Lift' }).click();
    await expect(motion.locator('[data-motion-state="lifted"]')).toBeVisible();
    await captureScreen(page, testInfo, 'styleguide-motion-lifted');
    await motion.getByRole('button', { name: 'Drop' }).click();

    await motion.getByRole('button', { name: 'Miniaturize' }).click();
    await expect(motion.getByRole('img', { name: 'Make the bed' })).toBeVisible();
    await motion.getByRole('button', { name: 'Bring back' }).click();

    await motion.getByRole('button', { name: 'File it' }).click();
    const wrapper = motion.locator('[data-motion-state="filed"]');
    await expect(wrapper).toHaveCSS('opacity', '0', { timeout: 3000 });
  });

  test('with reduced motion, cards move instantly', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/#/styleguide');
    const motion = page.getByRole('region', { name: 'Motion' });
    await motion.getByRole('button', { name: 'File it' }).click();
    // No animation: the card is already gone on the next frame.
    const opacity = await motion.getByRole('article', { name: 'Make the bed' }).evaluate(
      (el) =>
        new Promise<string>((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              resolve(getComputedStyle(el.parentElement ?? el).opacity);
            });
          });
        }),
    );
    expect(opacity).toBe('0');
  });

  test('Settings links to the style guide', async ({ page }) => {
    await page.goto('/');
    await finishFirstRun(page);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Settings' })
      .click();
    await page.getByRole('link', { name: 'Style guide' }).click();
    await expect(page).toHaveURL(/#\/styleguide$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Style guide' })).toBeVisible();
  });
});
