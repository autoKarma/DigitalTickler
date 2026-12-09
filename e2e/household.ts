/**
 * A lived-in household (part 11.6, D-189): a backup with a routine, daily, weekly and
 * one-time cards, a project, an idea, a zone and a week of history, every record with a
 * fixed id and fixed times, so the screens built from it are the same on every run. It is
 * built from a real export of the app, so its settings and categories are always valid,
 * and restored in Settings like any backup.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { expect, type Page, type TestInfo } from '@playwright/test';
import { plainPath } from './files';
import { skipHeadStart } from './firstRun';

type Row = Record<string, unknown>;
interface Backup {
  data: {
    cards: Row[];
    completions: Row[];
    routines: Row[];
    zones: Row[];
    meta: Row;
  };
}

/** Monday 7 December 2026: the household opens the app at 8 a.m. */
export const HOUSEHOLD_DAY = '2026-12-07';
export const HOUSEHOLD_MORNING = `${HOUSEHOLD_DAY}T08:00:00`;

const DAY = 86_400_000;
const daysBefore = (n: number) =>
  new Date(Date.parse(`${HOUSEHOLD_DAY}T00:00:00Z`) - n * DAY).toISOString().slice(0, 10);
const STAMP = '2026-11-30T09:00:00.000Z';
const HALL_STEPS = ['Buy paint', 'Tape the edges', 'First coat', 'Second coat'];

/** The household, from an exported template whose first card gives the card shape. */
export function household(template: Backup): Backup {
  const base = template.data.cards.at(0);
  if (!base) throw new Error('the template backup needs a card');
  const card = (id: string, title: string, fields: Row): Row => ({
    ...base,
    id,
    title,
    details: [],
    tabId: null,
    dueDate: null,
    recurrence: null,
    movedFrom: null,
    pulledFrom: null,
    pauses: [],
    routineId: null,
    zoneId: null,
    projectId: null,
    metrics: null,
    metricsResetOn: null,
    color: null,
    status: 'active',
    doneAt: null,
    filedOn: null,
    needsReschedule: false,
    reviewKeptOn: null,
    nudgedAt: null,
    dayPart: null,
    dayPlace: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...fields,
  });
  // Filed a week ago: catch-up offers a daily card's days from its filing day on.
  const daily = { categoryId: 'daily', filedOn: daysBefore(7) };
  const morning = { ...daily, routineId: 'h-routine-up' };
  const cards = [
    card('h-up', 'Get up before everyone else', morning),
    card('h-dressed', 'Get dressed, down to your shoes', morning),
    card('h-bed', 'Make the bed', morning),
    card('h-plants', 'Water the plants', daily),
    card('h-dog', 'Walk the dog', { ...daily, dayPart: 'evening', dayPlace: 0 }),
    card('h-laundry', 'Laundry', {
      categoryId: 'recurring',
      // A recurring card waits on its next time; last Monday's was done.
      dueDate: HOUSEHOLD_DAY,
      filedOn: daysBefore(7),
      recurrence: {
        freq: 'weekly',
        interval: 1,
        byWeekday: [1],
        weekStart: 0,
        start: '2026-11-02',
        end: { type: 'never' },
      },
    }),
    card('h-dentist', 'Call the dentist', { categoryId: 'oneTime', dueDate: HOUSEHOLD_DAY }),
    card('h-bill', 'Pay the water bill', { categoryId: 'oneTime', dueDate: daysBefore(3) }),
    card('h-library', 'Return library books', {
      categoryId: 'oneTime',
      tabId: 'nextWeek',
      filedOn: daysBefore(1),
    }),
    card('h-hall', 'Paint the hall', {
      categoryId: 'project',
      dueDate: '2026-12-20',
      details: [
        { id: 'h-hall-t', type: 'text', text: 'Soft white, two coats.' },
        ...HALL_STEPS.map((text, i) => ({
          id: `h-hall-${String(i + 1)}`,
          type: 'checklist',
          text,
          checked: i === 0,
          subtaskCardId: `subtask-h-hall-${String(i + 1)}`,
        })),
      ],
    }),
    // Each line of the project is backed by a one-time card that waits with it (D-117).
    ...HALL_STEPS.map((text, i) =>
      card(`subtask-h-hall-${String(i + 1)}`, `Paint the hall: ${text}`, {
        categoryId: 'oneTime',
        projectId: 'h-hall',
        filedOn: daysBefore(7),
        ...(i === 0 ? { status: 'done', doneAt: STAMP } : {}),
      }),
    ),
    card('h-garden', 'Plan a spring garden', { categoryId: 'idea', tabId: 'someday' }),
  ];
  // Last week: the routine done most days, the plants watered, the dog walked; Monday's
  // laundry done. Sunday 6 December was answered in full, so no catch-up is waiting.
  const completions: Row[] = [];
  const answer = (cardId: string, back: number, outcome: string, routineId: unknown = null) => {
    completions.push({
      id: `h-c-${cardId}-${String(back)}`,
      cardId,
      date: daysBefore(back),
      outcome,
      routineId,
      recordedAt: STAMP,
    });
  };
  for (let back = 1; back <= 7; back += 1) {
    for (const id of ['h-up', 'h-dressed', 'h-bed']) {
      answer(id, back, id === 'h-up' && back % 3 === 0 ? 'skipped' : 'completed', 'h-routine-up');
    }
    answer('h-plants', back, back === 4 ? 'skipped' : 'completed');
    answer('h-dog', back, 'completed');
  }
  answer('h-laundry', 7, 'completed');
  const routines = [
    {
      id: 'h-routine-up',
      name: 'Up and dressed',
      cardIds: ['h-up', 'h-dressed', 'h-bed'],
      dayPart: 'morning',
      dayPlace: 0,
      ownerId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ];
  const zones = [
    {
      id: 'h-zone-kitchen',
      name: 'Kitchen',
      color: null,
      tasks: [
        { id: 'h-k-1', title: 'Wipe counters', frequency: 'daily', cardId: null },
        { id: 'h-k-2', title: 'Mop the floor', frequency: 'weekly', cardId: null },
        { id: 'h-k-3', title: 'Clean the fridge', frequency: 'monthly', cardId: null },
      ],
      ownerId: null,
      createdAt: STAMP,
      updatedAt: STAMP,
    },
  ];
  return {
    ...template,
    data: {
      ...template.data,
      cards,
      completions,
      routines,
      zones,
      meta: { lastOpened: daysBefore(1), reviewDoneOn: daysBefore(1) },
    },
  };
}

/**
 * Opens the app on the household's Monday morning: a first run, a card to export as the
 * template, then the household restored in Settings. Ends on Today.
 */
export async function openHousehold(page: Page, testInfo: TestInfo): Promise<void> {
  await page.clock.setFixedTime(new Date(HOUSEHOLD_MORNING));
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await skipHeadStart(page);
  await page.getByRole('link', { name: 'New card' }).click();
  await page.getByRole('textbox', { name: 'Title' }).fill('Template');
  await page.getByLabel('Date').fill(HOUSEHOLD_DAY);
  await page.getByRole('button', { name: 'File', exact: true }).click();
  await expect(page.getByText('Filed “Template”')).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export my data' }).click();
  const templatePath = plainPath(testInfo, 'template.json');
  await (await download).saveAs(templatePath);
  const template = JSON.parse(await readFile(templatePath, 'utf8')) as Backup;

  const path = plainPath(testInfo, 'household.json');
  await writeFile(path, JSON.stringify(household(template)));
  await page.getByLabel('Backup file').setInputFiles(path);
  await page
    .getByRole('dialog', { name: 'Import this backup?' })
    .getByRole('button', { name: 'Replace my data' })
    .click();
  await expect(page.getByText('Imported 15 cards')).toBeVisible();
  await page.getByRole('link', { name: 'Today' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
}
