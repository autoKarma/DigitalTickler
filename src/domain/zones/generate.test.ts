import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { sequentialIds, type ModelContext } from '../model/ids';
import { localDate as d } from '../model/localDate';
import { createZone, zoneTask, type Zone } from '../model/zone';
import { nextOccurrence } from '../recurrence/occurrences';
import type { TabSettings } from '../tabs/engine';
import { placeCard } from '../advance/placement';
import { activePause } from '../advance/pause';
import { tabLayout } from '../tabs/engine';
import {
  NOTHING_LATER,
  draftStart,
  draftZoneCards,
  fileZoneCards,
  linkZoneCards,
  sectionOf,
  sectionStart,
  targetStart,
  tasksWithoutCards,
  zoneRule,
  type ReviewChoices,
} from './generate';

const SUNDAY: TabSettings = { mode: 'daysSeasons', weekStartsOn: 0, showMonthTabs: false };
const MONDAY: TabSettings = { ...SUNDAY, weekStartsOn: 1 };

const ctx = (now = '2026-12-05T22:00:00Z'): ModelContext => ({
  clock: fixedClock(now),
  newId: sequentialIds('g'),
});

function kitchen(color: string | null = '#ffd6e0'): Zone {
  const c = ctx();
  const zone = createZone({ name: 'Kitchen', color }, c);
  return {
    ...zone,
    tasks: [
      zoneTask('Wipe counters', 'daily', c),
      zoneTask('Mop the floor', 'weekly', c),
      zoneTask('Clean the fridge', 'monthly', c),
      zoneTask('   ', 'weekly', c),
      { ...zoneTask('Empty the dishwasher', 'daily', c), cardId: 'kept' },
      { ...zoneTask('Descale the kettle', 'monthly', c), cardId: 'gone' },
    ],
  };
}

const choices = (over: Partial<ReviewChoices> = {}): ReviewChoices => ({
  later: NOTHING_LATER,
  moved: new Map(),
  ...over,
});

describe('which tasks get cards (part 8.3, D-164)', () => {
  it('takes tasks with text and no card, or whose card was deleted', () => {
    const titles = tasksWithoutCards(kitchen(), new Set(['kept'])).map((t) => t.title);
    expect(titles).toEqual([
      'Wipe counters',
      'Mop the floor',
      'Clean the fridge',
      'Descale the kettle',
    ]);
  });

  it('drafts a card per task: title, type from the frequency, the zone and its color', () => {
    const zone = kitchen();
    const drafts = draftZoneCards(zone, new Set(['kept']), ctx());
    expect(
      drafts.map((x) => [x.card.title, x.card.categoryId, x.frequency, x.card.status]),
    ).toEqual([
      ['Wipe counters', 'daily', 'daily', 'draft'],
      ['Mop the floor', 'recurring', 'weekly', 'draft'],
      ['Clean the fridge', 'recurring', 'monthly', 'draft'],
      ['Descale the kettle', 'recurring', 'monthly', 'draft'],
    ]);
    for (const x of drafts) {
      expect(x.card.zoneId).toBe(zone.id);
      expect(x.card.color).toBe('#ffd6e0');
    }
    expect(drafts[0]?.taskId).toBe(zone.tasks[0]?.id);
  });

  it('a zone with no color leaves the cards in their type’s color', () => {
    const drafts = draftZoneCards(kitchen(null), new Set(), ctx());
    expect(drafts.every((x) => x.card.color === null)).toBe(true);
  });

  it('puts each frequency in its section', () => {
    expect([sectionOf('daily'), sectionOf('weekly'), sectionOf('monthly')]).toEqual([
      'today',
      'week',
      'month',
    ]);
  });
});

describe('where the sections start (D-164: the last day of the week or month)', () => {
  // Saturday Dec 5, 2026, 10 p.m.: the wish list's example.
  const saturday = d('2026-12-05');

  it('Today and Tomorrow', () => {
    expect(sectionStart('today', false, saturday, SUNDAY)).toBe('2026-12-05');
    expect(sectionStart('today', true, saturday, SUNDAY)).toBe('2026-12-06');
  });

  it('This week ends on the day before the week starts again; Next week a week later', () => {
    expect(sectionStart('week', false, saturday, SUNDAY)).toBe('2026-12-05');
    expect(sectionStart('week', true, saturday, SUNDAY)).toBe('2026-12-12');
    expect(sectionStart('week', false, saturday, MONDAY)).toBe('2026-12-06');
    expect(sectionStart('week', true, saturday, MONDAY)).toBe('2026-12-13');
    // A Sunday with weeks starting on Monday: the week ends today.
    expect(sectionStart('week', false, d('2026-12-06'), MONDAY)).toBe('2026-12-06');
  });

  it('This month and Next month end on their last day, across the year and in a leap year', () => {
    expect(sectionStart('month', false, saturday, SUNDAY)).toBe('2026-12-31');
    expect(sectionStart('month', true, saturday, SUNDAY)).toBe('2027-01-31');
    expect(sectionStart('month', true, d('2028-01-31'), SUNDAY)).toBe('2028-02-29');
    expect(sectionStart('month', false, d('2027-02-10'), SUNDAY)).toBe('2027-02-28');
  });
});

describe('repeating rules', () => {
  it('weekly: every week on the start’s weekday, with the week start from settings', () => {
    expect(zoneRule('weekly', d('2026-12-12'), MONDAY)).toEqual({
      freq: 'weekly',
      interval: 1,
      byWeekday: [6],
      weekStart: 1,
      start: '2026-12-12',
      end: { type: 'never' },
    });
  });

  it('monthly on a month’s last day stays on the last day, even in short months', () => {
    const rule = zoneRule('monthly', d('2026-11-30'), SUNDAY);
    expect(rule.monthly).toEqual({ by: 'dayOfMonth', day: 31 });
    expect(nextOccurrence(rule, d('2027-02-01'), { inclusive: true })).toBe('2027-02-28');
    expect(nextOccurrence(rule, d('2027-04-01'), { inclusive: true })).toBe('2027-04-30');
  });

  it('monthly on another day keeps that date', () => {
    expect(zoneRule('monthly', d('2026-12-17'), SUNDAY).monthly).toEqual({
      by: 'dayOfMonth',
      day: 17,
    });
  });
});

describe('cards put in a folder', () => {
  const today = d('2026-12-05');

  it('a date picked is the start', () => {
    expect(targetStart('weekly', { date: d('2026-12-09') }, today, SUNDAY)).toBe('2026-12-09');
  });

  it('a day folder is that day for every frequency', () => {
    for (const f of ['daily', 'weekly', 'monthly'] as const) {
      expect(targetStart(f, { tabId: 'wed' }, today, SUNDAY)).toBe('2026-12-09');
    }
  });

  it('a longer folder: its first day for a daily card, its last day for a repeating one', () => {
    expect(targetStart('daily', { tabId: 'thisMonth' }, today, SUNDAY)).toBe('2026-12-13');
    expect(targetStart('weekly', { tabId: 'thisMonth' }, today, SUNDAY)).toBe('2026-12-31');
    // On a Saturday the day folders reach Friday, so Next week is just next Saturday.
    expect(targetStart('daily', { tabId: 'nextWeek' }, today, SUNDAY)).toBe('2026-12-12');
    expect(targetStart('monthly', { tabId: 'nextMonth' }, today, SUNDAY)).toBe('2027-01-31');
  });

  it('Someday, or a folder with no dates, has no start', () => {
    expect(targetStart('weekly', { tabId: 'someday' }, today, SUNDAY)).toBeNull();
    expect(targetStart('daily', { tabId: 'archive' }, today, SUNDAY)).toBeNull();
  });

  it('a moved card starts where it was put, the others where their section says', () => {
    const drafts = draftZoneCards(kitchen(), new Set(['kept']), ctx());
    const [daily, weekly, monthly] = drafts;
    if (!daily || !weekly || !monthly) throw new Error('missing drafts');
    const chosen = choices({
      later: { today: true, week: false, month: true },
      moved: new Map([[weekly.taskId, { tabId: 'wed' }]]),
    });
    expect(draftStart(daily, chosen, today, SUNDAY)).toBe('2026-12-06');
    expect(draftStart(weekly, chosen, today, SUNDAY)).toBe('2026-12-09');
    expect(draftStart(monthly, chosen, today, SUNDAY)).toBe('2027-01-31');
  });
});

describe('File (D-164)', () => {
  const today = d('2026-12-05');
  const c = ctx();
  const layout = tabLayout(today, SUNDAY);
  const drafts = draftZoneCards(kitchen(), new Set(['kept']), c);
  const byTitle = (cards: { title: string }[], title: string) => {
    const card = cards.find((x) => x.title === title);
    if (!card) throw new Error(`no ${title}`);
    return card as ReturnType<typeof fileZoneCards>[number];
  };

  it('with nothing changed: daily from today, weekly this Saturday, monthly on Dec 31', () => {
    const cards = fileZoneCards(drafts, choices(), today, SUNDAY, c);
    expect(cards.every((x) => x.status === 'active' && x.filedOn === today)).toBe(true);
    const daily = byTitle(cards, 'Wipe counters');
    expect(daily).toMatchObject({ dueDate: null, pauses: [], recurrence: null });
    expect(placeCard(daily, 'daily', today, layout)).toBe('sat');
    const weekly = byTitle(cards, 'Mop the floor');
    expect(weekly.dueDate).toBe('2026-12-05');
    expect(weekly.recurrence).toMatchObject({ freq: 'weekly', byWeekday: [6] });
    const monthly = byTitle(cards, 'Clean the fridge');
    expect(monthly.dueDate).toBe('2026-12-31');
    expect(monthly.recurrence?.monthly).toEqual({ by: 'dayOfMonth', day: 31 });
    expect(placeCard(monthly, 'recurring', today, layout)).toBe('thisMonth');
  });

  it('Tomorrow: a daily card is paused until tomorrow, so today counts no skip', () => {
    const cards = fileZoneCards(
      drafts,
      choices({ later: { today: true, week: true, month: true } }),
      today,
      SUNDAY,
      c,
    );
    const daily = byTitle(cards, 'Wipe counters');
    expect(daily.pauses).toEqual([{ from: '2026-12-05', until: '2026-12-06' }]);
    expect(activePause(daily, today)).not.toBeNull();
    expect(activePause(daily, d('2026-12-06'))).toBeNull();
    expect(placeCard(daily, 'daily', today, layout)).toBe('sun');
    expect(byTitle(cards, 'Mop the floor').dueDate).toBe('2026-12-12');
    expect(byTitle(cards, 'Clean the fridge').dueDate).toBe('2027-01-31');
  });

  it('cards put in folders start there; Someday waits, paused, with a rule ready', () => {
    const [daily, weekly, monthly] = drafts;
    if (!daily || !weekly || !monthly) throw new Error('missing drafts');
    const cards = fileZoneCards(
      drafts,
      choices({
        moved: new Map([
          [daily.taskId, { tabId: 'thisMonth' }],
          [weekly.taskId, { tabId: 'someday' }],
          [monthly.taskId, { date: d('2026-12-17') }],
        ]),
      }),
      today,
      SUNDAY,
      c,
    );
    const dailyCard = byTitle(cards, 'Wipe counters');
    expect(dailyCard.pauses).toEqual([{ from: '2026-12-05', until: '2026-12-13' }]);
    const weeklyCard = byTitle(cards, 'Mop the floor');
    expect(weeklyCard).toMatchObject({ tabId: 'someday', dueDate: null });
    expect(weeklyCard.pauses).toEqual([{ from: '2026-12-05', until: null }]);
    expect(weeklyCard.recurrence?.byWeekday).toEqual([6]);
    expect(placeCard(weeklyCard, 'recurring', today, layout)).toBe('someday');
    const monthlyCard = byTitle(cards, 'Clean the fridge');
    expect(monthlyCard.dueDate).toBe('2026-12-17');
    expect(monthlyCard.recurrence?.monthly).toEqual({ by: 'dayOfMonth', day: 17 });
  });

  it('a daily card put on today is simply active', () => {
    const [daily] = drafts;
    if (!daily) throw new Error('missing draft');
    const [card] = fileZoneCards(
      [daily],
      choices({ moved: new Map([[daily.taskId, { tabId: 'sat' }]]) }),
      today,
      SUNDAY,
      c,
    );
    expect(card?.pauses).toEqual([]);
  });

  it('links each task to its new card and leaves the rest alone', () => {
    const zone = kitchen();
    const zoneDrafts = draftZoneCards(zone, new Set(['kept']), c);
    const cards = fileZoneCards(zoneDrafts, choices(), today, SUNDAY, c);
    const linked = linkZoneCards(zone, zoneDrafts, cards, ctx('2026-12-05T23:00:00Z'));
    expect(linked.tasks.map((t) => t.cardId)).toEqual([
      cards[0]?.id,
      cards[1]?.id,
      cards[2]?.id,
      null,
      'kept',
      cards[3]?.id,
    ]);
    expect(linked.updatedAt).toBe('2026-12-05T23:00:00.000Z');
  });
});
