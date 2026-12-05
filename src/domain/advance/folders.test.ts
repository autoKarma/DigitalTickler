import { describe, expect, it } from 'vitest';
import type { RecurrenceRule } from '../model/recurrence';
import { completeCard } from './actions';
import { folderCards, isTodayFolder } from './folders';
import { CATEGORIES, SETTINGS, active, d, testCtx } from './testkit';

// Wednesday.
const today = d('2026-12-02');

function inFolder(tabId: string, cards: Parameters<typeof folderCards>[0]['cards']) {
  return folderCards({ cards, categories: CATEGORIES, today, settings: SETTINGS }, tabId).map(
    (c) => c.title,
  );
}

describe('folderCards (part 6.4)', () => {
  it('lists the cards behind a folder, as the card box places them', () => {
    const idea = active({ categoryId: 'idea', title: 'Idea', tabId: 'someday' });
    const project = active({ categoryId: 'project', title: 'Project', tabId: 'someday' });
    const later = active({ categoryId: 'oneTime', title: 'Later', tabId: 'nextMonth' });
    expect(inFolder('someday', [idea, project, later])).toEqual(['Project', 'Idea']);
    expect(inFolder('nextMonth', [idea, project, later])).toEqual(['Later']);
  });

  it('puts dated cards behind the day tab of their date', () => {
    const sat = active({ categoryId: 'oneTime', title: 'Saturday', dueDate: d('2026-12-05') });
    expect(inFolder('sat', [sat])).toEqual(['Saturday']);
    expect(inFolder('fri', [sat])).toEqual([]);
  });

  it('lists archived cards in Archive, and leaves out drafts and finished cards', () => {
    const archived = active({ categoryId: 'oneTime', title: 'Old', status: 'archived' });
    const draft = active({ categoryId: 'idea', title: 'Draft', status: 'draft', tabId: 'someday' });
    const done = active({ categoryId: 'idea', title: 'Done', status: 'done', tabId: 'someday' });
    expect(inFolder('archive', [archived, draft, done])).toEqual(['Old']);
    expect(inFolder('someday', [archived, draft, done])).toEqual([]);
  });

  it('leaves out a project’s subtask cards until they are scheduled (D-117)', () => {
    const waiting = active({ categoryId: 'oneTime', title: 'Waiting', projectId: 'p' });
    const scheduled = active({
      categoryId: 'oneTime',
      title: 'Scheduled',
      projectId: 'p',
      tabId: 'someday',
    });
    expect(inFolder('someday', [waiting, scheduled])).toEqual(['Scheduled']);
  });

  it('orders the cards as on Today: by kind, then oldest first', () => {
    const idea = active({ categoryId: 'idea', title: 'Idea', tabId: 'someday' });
    const one = active({ categoryId: 'oneTime', title: 'One', tabId: 'someday' });
    expect(inFolder('someday', [idea, one])).toEqual(['One', 'Idea']);
  });

  it('knows which folder is today’s', () => {
    expect(isTodayFolder('wed', today, SETTINGS)).toBe(true);
    expect(isTodayFolder('thu', today, SETTINGS)).toBe(false);
    expect(isTodayFolder('someday', today, SETTINGS)).toBe(false);
  });
});

describe('completing a card from a folder (part 6.4)', () => {
  const ctx = testCtx('2026-12-02T15:00:00Z');
  const saturdays: RecurrenceRule = {
    freq: 'weekly',
    interval: 1,
    byWeekday: [6],
    start: d('2026-11-07'),
    end: { type: 'never' },
  };

  it('a one-time card, idea or project in Someday is done', () => {
    for (const kind of ['oneTime', 'idea', 'project'] as const) {
      const card = active({ categoryId: kind, tabId: 'someday' });
      const { card: after, records } = completeCard(card, kind, today, ctx);
      expect(after).toMatchObject({ status: 'done', doneAt: '2026-12-02T15:00:00.000Z' });
      expect(records).toMatchObject([{ date: '2026-12-02', outcome: 'completed' }]);
    }
  });

  it('a recurring card done on Wednesday from Saturday counts as Saturday’s, then moves on', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: saturdays,
      dueDate: d('2026-12-05'),
    });
    const { card: after, records } = completeCard(card, 'recurring', today, ctx);
    expect(records).toMatchObject([{ date: '2026-12-05', outcome: 'completed' }]);
    expect(after.dueDate).toBe('2026-12-12');
  });

  it('across a month and a year boundary', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: saturdays,
      dueDate: d('2027-01-02'),
    });
    const { card: after, records } = completeCard(card, 'recurring', d('2026-12-30'), ctx);
    expect(records[0]?.date).toBe('2027-01-02');
    expect(after.dueDate).toBe('2027-01-09');
  });

  it('a monthly card done early in the month before', () => {
    const firsts: RecurrenceRule = {
      freq: 'monthly',
      interval: 1,
      monthly: { by: 'dayOfMonth', day: 1 },
      start: d('2026-01-01'),
      end: { type: 'never' },
    };
    const card = active({ categoryId: 'recurring', recurrence: firsts, dueDate: d('2027-01-01') });
    const { card: after, records } = completeCard(card, 'recurring', today, ctx);
    expect(records[0]?.date).toBe('2027-01-01');
    expect(after.dueDate).toBe('2027-02-01');
  });
});
