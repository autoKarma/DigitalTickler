/**
 * Browsing every card (part 7.2a, WL 7.10): where each card is, and search, filters and sort.
 */
import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import type { RecurrenceRule } from '../model/recurrence';
import { active, CATEGORIES, d, SETTINGS } from '../advance/testkit';
import { browseCards, cardWhere, DEFAULT_QUERY, matchesSearch, type CardQuery } from './browse';

// Thursday, Dec 3 2026; weeks start on Sunday.
const today = d('2026-12-03');
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};

function cards(): Card[] {
  return [
    active({ categoryId: 'daily', title: 'Make the bed', filedOn: today }),
    active({
      categoryId: 'recurring',
      title: 'Water plants',
      recurrence: saturdays,
      dueDate: d('2026-12-05'),
    }),
    active({ categoryId: 'oneTime', title: 'Call mom', dueDate: today }),
    active({ categoryId: 'oneTime', title: 'Pay rent', dueDate: d('2026-12-01') }),
    active({ categoryId: 'oneTime', title: 'Book flights', dueDate: d('2026-12-19') }),
    active({ categoryId: 'idea', title: 'Learn pottery', tabId: 'someday' }),
    active({ categoryId: 'project', title: 'Clean the garage', tabId: 'nextMonth' }),
    active({ categoryId: 'oneTime', title: 'Old receipt', status: 'archived', tabId: 'archive' }),
    active({
      categoryId: 'oneTime',
      title: 'Bought milk',
      status: 'done',
      doneAt: '2026-12-02T10:00:00.000Z',
    }),
    active({ categoryId: 'oneTime', title: 'Half written', status: 'draft' }),
  ];
}

const run = (query: Partial<CardQuery> = {}, all: Card[] = cards()) =>
  browseCards({
    cards: all,
    categories: CATEGORIES,
    today,
    settings: SETTINGS,
    query: { ...DEFAULT_QUERY, ...query },
  }).map((row) => row.card.title);

describe('cardWhere: where a card is', () => {
  const where = (card: Card) => cardWhere(card, 'oneTime', today, SETTINGS);

  it('today, a day tab this week, a later date, or an undated folder', () => {
    expect(where(active({ categoryId: 'oneTime', dueDate: today }))).toEqual({ type: 'today' });
    expect(where(active({ categoryId: 'oneTime', dueDate: d('2026-12-01') }))).toEqual({
      type: 'today',
    });
    expect(where(active({ categoryId: 'oneTime', dueDate: d('2026-12-05') }))).toEqual({
      type: 'tab',
      tabId: 'sat',
    });
    expect(where(active({ categoryId: 'oneTime', dueDate: d('2026-12-19') }))).toEqual({
      type: 'date',
      date: '2026-12-19',
      tabId: 'thisMonth',
    });
    expect(where(active({ categoryId: 'idea', tabId: 'someday' }))).toEqual({
      type: 'tab',
      tabId: 'someday',
    });
  });

  it('every day for a daily card, and archived, done or draft otherwise', () => {
    expect(cardWhere(active({ categoryId: 'daily' }), 'daily', today, SETTINGS)).toEqual({
      type: 'daily',
    });
    expect(where(active({ categoryId: 'oneTime', status: 'archived', tabId: 'archive' }))).toEqual({
      type: 'archive',
    });
    expect(
      where(active({ categoryId: 'oneTime', status: 'done', doneAt: '2026-12-02T10:00:00.000Z' })),
    ).toEqual({ type: 'done' });
    expect(where(active({ categoryId: 'oneTime', status: 'draft' }))).toEqual({ type: 'draft' });
  });
});

describe('browseCards', () => {
  it('shows the cards in the box by default, in box order: today first, then by date, then folders', () => {
    expect(run()).toEqual([
      'Make the bed',
      'Call mom',
      'Pay rent',
      'Water plants',
      'Book flights',
      'Clean the garage',
      'Learn pottery',
    ]);
  });

  it('shows done, archived and draft cards when picked in Status', () => {
    expect(run({ statuses: ['archived', 'done', 'draft'] })).toEqual([
      'Old receipt',
      'Bought milk',
      'Half written',
    ]);
  });

  it('filters by type (any of those picked)', () => {
    expect(run({ categoryIds: ['idea', 'project'] })).toEqual([
      'Clean the garage',
      'Learn pottery',
    ]);
  });

  it('filters by folder, as the box places the card', () => {
    expect(run({ tabIds: ['thu'] })).toEqual(['Make the bed', 'Call mom', 'Pay rent']);
    expect(run({ tabIds: ['sat', 'someday'] })).toEqual(['Water plants', 'Learn pottery']);
  });

  it('filters by due: overdue, today, this week, no date', () => {
    expect(run({ due: 'overdue' })).toEqual(['Pay rent']);
    expect(run({ due: 'today' })).toEqual(['Make the bed', 'Call mom', 'Pay rent']);
    expect(run({ due: 'week' })).toEqual(['Make the bed', 'Call mom', 'Pay rent', 'Water plants']);
    expect(run({ due: 'none' })).toEqual(['Clean the garage', 'Learn pottery']);
  });

  it('filters by routine, by project and by zone (8.3)', () => {
    const all = cards();
    const [bed] = all;
    if (!bed) throw new Error('no card');
    const inRoutine = { ...bed, routineId: 'morning' };
    const subtask = active({
      categoryId: 'oneTime',
      title: 'Haul boxes',
      projectId: 'garage',
      tabId: 'someday',
    });
    const set = [inRoutine, ...all.slice(1), subtask];
    expect(run({ routineId: 'morning' }, set)).toEqual(['Make the bed']);
    expect(run({ projectId: 'garage' }, set)).toEqual(['Haul boxes']);
    const inZone = [{ ...bed, zoneId: 'bedroom' }, ...all.slice(1)];
    expect(run({ zoneId: 'bedroom' }, inZone)).toEqual(['Make the bed']);
  });

  it('searches titles and details, ignoring case and accents', () => {
    const all = [
      ...cards(),
      active({
        categoryId: 'idea',
        title: 'Café list',
        tabId: 'someday',
        details: [{ id: 'b1', type: 'text', text: 'Try the new BAKERY downtown' }],
      }),
    ];
    expect(run({ search: 'cafe' }, all)).toEqual(['Café list']);
    expect(run({ search: '  bakery ' }, all)).toEqual(['Café list']);
    expect(run({ search: 'water PLA' }, all)).toEqual(['Water plants']);
    expect(run({ search: 'zzz' }, all)).toEqual([]);
  });

  it('sorts by title, type, newest or last changed', () => {
    expect(run({ sort: 'title' }).slice(0, 3)).toEqual([
      'Book flights',
      'Call mom',
      'Clean the garage',
    ]);
    expect(run({ sort: 'type' })).toEqual([
      'Make the bed',
      'Water plants',
      'Book flights',
      'Call mom',
      'Pay rent',
      'Learn pottery',
      'Clean the garage',
    ]);
    const idea = (title: string, createdAt: string, updatedAt: string): Card => ({
      ...active({ categoryId: 'idea', title, tabId: 'someday' }),
      createdAt,
      updatedAt,
    });
    const older = idea('Older', '2026-01-01T00:00:00.000Z', '2026-12-02T00:00:00.000Z');
    const newer = idea('Newer', '2026-06-01T00:00:00.000Z', '2026-06-01T00:00:00.000Z');
    expect(run({ sort: 'newest' }, [older, newer])).toEqual(['Newer', 'Older']);
    expect(run({ sort: 'updated' }, [newer, older])).toEqual(['Older', 'Newer']);
  });

  it('matchesSearch treats an empty search as a match', () => {
    expect(matchesSearch(active({ categoryId: 'idea', title: 'Anything' }), '   ')).toBe(true);
  });
});

describe('paused cards (part 7.2c)', () => {
  it('a paused daily card shows where it waits, and the row says it is paused', () => {
    const card = active({
      categoryId: 'daily',
      filedOn: d('2026-11-01'),
      tabId: 'someday',
      pauses: [{ from: d('2026-12-01'), until: null }],
    });
    const [row] = browseCards({
      cards: [card],
      categories: CATEGORIES,
      today: d('2026-12-03'),
      settings: SETTINGS,
      query: DEFAULT_QUERY,
    });
    expect(row).toMatchObject({ where: { type: 'tab', tabId: 'someday' }, paused: true });
  });
});
