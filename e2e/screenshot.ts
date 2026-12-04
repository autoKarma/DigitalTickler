import type { Page, TestInfo } from '@playwright/test';

/**
 * Saves a full-page screenshot to `screenshots/<project>/<name>.png` (uploaded by CI)
 * and attaches it to the HTML report.
 */
export async function captureScreen(
  page: Page,
  testInfo: TestInfo,
  name: string,
  /** Full page by default; pass false mid-drag (a full-page shot resizes the window, which cancels a drag). */
  fullPage = true,
): Promise<void> {
  const path = `screenshots/${testInfo.project.name}/${name}.png`;
  const body = await page.screenshot({ path, fullPage });
  await testInfo.attach(name, { body, contentType: 'image/png' });
}
