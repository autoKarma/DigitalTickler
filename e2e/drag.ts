import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Picks up a card by its Done half, carries it onto a folder in the slide-out menu, and
 * returns the menu and a `drop()` to let go. `scope` narrows where the card is looked for
 * (a day in catch-up, where the same card can be on several days).
 */
export async function carryTo(
  page: Page,
  title: string,
  folder: string,
  scope: Page | Locator = page,
) {
  return carryFrom(page, scope.getByRole('button', { name: `Done: ${title}` }), folder);
}

/** Picks up whatever `half` is (a card's tap half, a subtask line) and carries it to a folder. */
export async function carryFrom(page: Page, half: Locator, folder: string) {
  // Cards slide into place when others leave: wait until this one has settled.
  await expect(async () => {
    const a = await half.boundingBox();
    await page.waitForTimeout(50);
    const b = await half.boundingBox();
    expect([a?.x, a?.y]).toEqual([b?.x, b?.y]);
  }).toPass();
  const from = await half.boundingBox();
  if (!from) throw new Error('no card');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 - 8, { steps: 4 });
  const menu = page.getByRole('dialog');
  await expect(menu).toBeVisible();
  const target = menu.getByRole('button', { name: `File in ${folder}` });
  // Wait for the menu to finish sliding in before aiming at a folder.
  await expect(async () => {
    const a = await target.boundingBox();
    await page.waitForTimeout(50);
    const b = await target.boundingBox();
    expect(a?.x).toBe(b?.x);
  }).toPass();
  const to = await target.boundingBox();
  if (!to) throw new Error('no folder');
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await expect(target).toHaveAttribute('data-over', 'true');
  return { menu, drop: () => page.mouse.up() };
}
