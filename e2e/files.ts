import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';

/**
 * A path for a file this test writes, without the test's title in it. A file chosen from a
 * folder whose name has a curly apostrophe or an emoji (as many titles here do) reaches the
 * page's file input empty-handed, so a backup restored from `testInfo.outputPath` silently
 * does nothing (found in part 11.6a).
 */
export const plainPath = (testInfo: TestInfo, name: string): string =>
  join(testInfo.project.outputDir, `${testInfo.testId}-${name}`);
