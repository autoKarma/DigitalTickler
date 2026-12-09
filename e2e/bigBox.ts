/**
 * A big card box for performance tests (11.2, D-180): a backup with about 1,000 cards and a
 * year of history, built from a real export so its settings and categories are valid.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { skipHeadStart } from './firstRun';

interface Backup {
  data: { cards: Record<string, unknown>[]; completions: Record<string, unknown>[] };
}

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The cards: daily cards with a year of completions, one-time cards spread over the next
 * year (some today), projects with checklists, ideas, and cards already done.
 */
export function bigBox(template: Backup, today: string, total = 1000): Backup {
  const start = Date.parse(`${today}T00:00:00Z`);
  const base = template.data.cards.at(0);
  if (!base) throw new Error('the template backup needs a card');
  const stamp = `${today}T10:00:00.000Z`;
  const cards: Record<string, unknown>[] = [];
  const completions: Record<string, unknown>[] = [];
  const card = (i: number, fields: Record<string, unknown>) => {
    const id = `big-${String(i).padStart(4, '0')}`;
    cards.push({
      ...base,
      id,
      title: `Card ${String(i)}`,
      details: [],
      tabId: null,
      dueDate: null,
      recurrence: null,
      status: 'active',
      doneAt: null,
      createdAt: stamp,
      updatedAt: stamp,
      ...fields,
    });
    return id;
  };
  for (let i = 0; i < total; i += 1) {
    const kind = i % 20;
    if (kind === 0) {
      // Daily, with a year of history: done most days, skipped some.
      const id = card(i, { categoryId: 'daily', title: `Daily ${String(i)}` });
      for (let d = 1; d <= 365; d += 1) {
        completions.push({
          id: `${id}-${String(d)}`,
          cardId: id,
          date: iso(start - d * DAY),
          outcome: d % 7 === 0 ? 'skipped' : 'completed',
          routineId: null,
          recordedAt: stamp,
        });
      }
    } else if (kind === 1) {
      card(i, {
        categoryId: 'project',
        title: `Project ${String(i)}`,
        dueDate: iso(start + (i % 90) * DAY),
        details: [
          { id: `${String(i)}-t`, type: 'text', text: 'Notes about this project.' },
          ...[1, 2, 3, 4, 5].map((n) => ({
            id: `${String(i)}-${String(n)}`,
            type: 'checklist',
            text: `Step ${String(n)}`,
            checked: n < 3,
            subtaskCardId: null,
          })),
        ],
      });
    } else if (kind === 2) {
      card(i, {
        categoryId: 'idea',
        title: `Idea ${String(i)}`,
        dueDate: iso(start + (i % 365) * DAY),
      });
    } else if (kind === 3) {
      card(i, {
        categoryId: 'oneTime',
        title: `Done ${String(i)}`,
        status: 'done',
        dueDate: iso(start - (i % 300) * DAY),
        doneAt: stamp,
      });
    } else {
      // One-time cards over the next year; a few are today's.
      const offset = i % 97 === 4 ? 0 : 1 + (i % 365);
      card(i, { categoryId: 'oneTime', dueDate: iso(start + offset * DAY) });
    }
  }
  return { ...template, data: { ...template.data, cards, completions } };
}

/**
 * Starts from an empty box, exports it as a template, and restores the big box from the
 * welcome screen. Ends on Today.
 */
export async function openBigBox(page: Page, testInfo: TestInfo, today: string, total = 1000) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await skipHeadStart(page);
  // A card makes the template's card shape; then export it.
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Template');
  await page.getByLabel('Date').fill(today);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Template”')).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data' }).click();
  const templatePath = testInfo.outputPath('template.json');
  await (await download).saveAs(templatePath);
  const template = JSON.parse(await readFile(templatePath, 'utf8')) as Backup;

  const path = testInfo.outputPath('big-box.json');
  await writeFile(path, JSON.stringify(bigBox(template, today, total)));
  await page.getByLabel('Backup file').setInputFiles(path);
  await page
    .getByRole('dialog', { name: 'Import this backup?' })
    .getByRole('button', { name: 'Replace my data' })
    .click();
  await expect(page.getByText(/^Imported \d+ cards/)).toBeVisible({ timeout: 30_000 });
}
