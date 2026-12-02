import type { Page, TestInfo } from '@playwright/test';

/**
 * Saves a full-page screenshot to `screenshots/<project>/<name>.png` (uploaded by CI)
 * and attaches it to the HTML report.
 */
export async function captureScreen(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  const path = `screenshots/${testInfo.project.name}/${name}.png`;
  const body = await page.screenshot({ path, fullPage: true });
  await testInfo.attach(name, { body, contentType: 'image/png' });
}
