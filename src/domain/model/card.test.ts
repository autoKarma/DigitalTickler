import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import {
  canFinish,
  cardProblems,
  checklistItem,
  cleanDetails,
  createCard,
  finishCard,
  finishProblems,
  textBlock,
  touch,
  upgradeCard,
  type Card,
} from './card';
import { sequentialIds } from './ids';
import { localDate } from './localDate';
import type { RecurrenceRule } from './recurrence';

const NOW = '2026-12-02T10:00:00.000Z';
const ctx = () => ({ clock: fixedClock(NOW), newId: sequentialIds('c') });

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1],
  start: localDate('2026-12-07'),
  end: { type: 'never' },
};

function card(overrides: Partial<Card> = {}): Card {
  return { ...createCard({ categoryId: 'oneTime' }, ctx()), ...overrides };
}

describe('upgradeCard (a copy saved by an older version)', () => {
  it('fills in fields added since, with the same defaults as the migrations', () => {
    const old: Record<string, unknown> = { ...card({ title: 'Old' }) };
    delete old.pauses;
    delete old.color;
    delete old.reviewKeptOn;
    const upgraded = upgradeCard(old);
    if (!upgraded) throw new Error('not upgraded');
    expect(upgraded.pauses).toEqual([]);
    expect(upgraded.color).toBeNull();
    expect(upgraded.reviewKeptOn).toBeNull();
    expect(upgraded.title).toBe('Old');
    expect(cardProblems(upgraded)).toEqual([]);
  });

  it('keeps the values a card has, and returns a current card as it is', () => {
    const current = card({
      color: '#aabbcc',
      pauses: [{ from: localDate('2026-12-01'), until: null }],
    });
    expect(upgradeCard(current)).toBe(current);
  });

  it('is null for something that is not a card', () => {
    expect(upgradeCard(null)).toBeNull();
    expect(upgradeCard('card')).toBeNull();
    expect(upgradeCard({ title: 'no id' })).toBeNull();
    expect(upgradeCard({ id: 'x', title: 'no type' })).toBeNull();
  });
});

describe('pauses', () => {
  const pause = (from: string, until: string | null) => ({
    from: localDate(from),
    until: until === null ? null : localDate(until),
  });
  const problems = (pauses: unknown) =>
    cardProblems(card({ pauses: pauses as Card['pauses'] })).map((p) => p.code);

  it('accepts pauses in order, with only the last one open', () => {
    expect(problems([])).toEqual([]);
    expect(problems([pause('2026-11-01', '2026-11-05'), pause('2026-11-05', null)])).toEqual([]);
  });

  it('refuses a pause that ends before it starts, an open one before the last, or out of order', () => {
    expect(problems([pause('2026-11-05', '2026-11-05')])).toEqual(['invalidPauses']);
    expect(problems([pause('2026-11-01', null), pause('2026-11-05', null)])).toEqual([
      'invalidPauses',
    ]);
    expect(problems([pause('2026-11-05', '2026-11-08'), pause('2026-11-06', null)])).toEqual([
      'invalidPauses',
    ]);
    expect(problems([{ from: 'nope', until: null }])).toEqual(['invalidPauses']);
    expect(problems([null])).toEqual(['invalidPauses']);
    expect(problems('x')).toEqual(['invalidPauses']);
  });
});

describe('color (part 7.2d, D-141)', () => {
  it('starts as the type’s color; a hex color is fine, anything else is a problem', () => {
    expect(card().color).toBeNull();
    expect(cardProblems(card({ color: '#a1b2c3' }))).toEqual([]);
    expect(cardProblems(card({ color: 'pink' })).map((p) => p.code)).toEqual(['invalidCardColor']);
  });
});

describe('createCard', () => {
  it('creates an empty draft with defaults and timestamps from the clock', () => {
    expect(createCard({ categoryId: 'oneTime' }, ctx())).toEqual<Card>({
      id: 'c-1',
      title: '',
      categoryId: 'oneTime',
      details: [],
      tabId: null,
      dueDate: null,
      recurrence: null,
      routineId: null,
      zoneId: null,
      projectId: null,
      followUpOf: null,
      metrics: null,
      color: null,
      ownerId: null,
      assigneeId: null,
      status: 'draft',
      createdAt: NOW,
      updatedAt: NOW,
      doneAt: null,
      filedOn: null,
      needsReschedule: false,
      reviewKeptOn: null,
      nudgedAt: null,
      dayPart: null,
      dayPlace: null,
      metricsResetOn: null,
      movedFrom: null,
      pulledFrom: null,
      pauses: [],
    });
  });

  it('takes any provided fields', () => {
    const c = createCard(
      {
        categoryId: 'recurring',
        title: 'Water plants',
        recurrence: weekly,
        zoneId: 'z1',
        ownerId: 'me',
      },
      ctx(),
    );
    expect(c).toMatchObject({
      title: 'Water plants',
      categoryId: 'recurring',
      recurrence: weekly,
      zoneId: 'z1',
      ownerId: 'me',
      status: 'draft',
    });
  });
});

describe('detail blocks', () => {
  it('creates text and checklist blocks with generated ids', () => {
    const c = ctx();
    expect(textBlock('Use the blue bucket', c)).toEqual({
      id: 'c-1',
      type: 'text',
      text: 'Use the blue bucket',
    });
    expect(checklistItem('Buy soil', c)).toEqual({
      id: 'c-2',
      type: 'checklist',
      text: 'Buy soil',
      checked: false,
      subtaskCardId: null,
    });
    expect(checklistItem('Done already', c, true).checked).toBe(true);
  });

  it('cleanDetails drops blank checklist items but keeps text and filled items', () => {
    const c = ctx();
    const details = [
      textBlock('', c),
      checklistItem('  ', c),
      checklistItem('Rake', c),
      textBlock('note', c),
    ];
    expect(cleanDetails(details).map((b) => b.id)).toEqual(['c-1', 'c-3', 'c-4']);
  });
});

describe('finishProblems / canFinish', () => {
  const codes = (c: Card, kind: Parameters<typeof finishProblems>[1]) =>
    finishProblems(c, kind).map((p) => p.code);

  it('always requires a title, ignoring whitespace', () => {
    expect(codes(card({ title: '' }), 'idea')).toEqual(['titleRequired']);
    expect(codes(card({ title: '  \n ' }), 'project')).toEqual(['titleRequired']);
    expect(canFinish(card({ title: '' }), 'daily')).toBe(false);
  });

  it('finishes a repeating card with no schedule behind Weekly or Monthly (D-173)', () => {
    for (const tabId of ['weekly', 'monthly']) {
      expect(codes(card({ title: 'Mop floors', tabId }), 'recurring')).toEqual([]);
    }
    expect(codes(card({ title: 'Mop floors', tabId: 'someday' }), 'recurring')).toEqual([
      'recurrenceRequired',
    ]);
  });

  it('finishes daily, idea and project cards with just a title', () => {
    for (const kind of ['daily', 'idea', 'project'] as const) {
      expect(canFinish(card({ title: 'Make bed' }), kind)).toBe(true);
    }
  });

  it('requires a recurring card to have a recurrence', () => {
    expect(codes(card({ title: 'Vacuum' }), 'recurring')).toEqual(['recurrenceRequired']);
    expect(canFinish(card({ title: 'Vacuum', recurrence: weekly }), 'recurring')).toBe(true);
  });

  it('rejects a recurring card with an invalid recurrence', () => {
    const bad = { ...weekly, byWeekday: [] };
    expect(codes(card({ title: 'Vacuum', recurrence: bad }), 'recurring')).toEqual([
      'invalidRecurrence',
    ]);
  });

  it('lets a project’s subtask card travel with the project, with no tab or date (D-117)', () => {
    expect(canFinish(card({ title: 'Call plumber', projectId: 'p1' }), 'oneTime')).toBe(true);
  });

  it('requires a one-time card to have a tab or a date', () => {
    expect(codes(card({ title: 'Call plumber' }), 'oneTime')).toEqual(['tabOrDateRequired']);
    expect(canFinish(card({ title: 'Call plumber', tabId: 'thu' }), 'oneTime')).toBe(true);
    expect(
      canFinish(card({ title: 'Call plumber', dueDate: localDate('2026-12-10') }), 'oneTime'),
    ).toBe(true);
  });

  it('lists every missing piece at once', () => {
    expect(codes(card(), 'oneTime')).toEqual(['titleRequired', 'tabOrDateRequired']);
    expect(codes(card(), 'recurring')).toEqual(['titleRequired', 'recurrenceRequired']);
  });
});

describe('finishCard', () => {
  it('activates the card, trims the title, cleans details and touches it', () => {
    const c = ctx();
    const draft = card({
      title: '  Vacuum stairs ',
      recurrence: weekly,
      details: [checklistItem('', c), checklistItem('Top step', c)],
    });
    const later = fixedClock('2026-12-02T11:00:00Z');
    const result = finishCard(draft, 'recurring', later);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.card).toMatchObject({
      title: 'Vacuum stairs',
      status: 'active',
      updatedAt: '2026-12-02T11:00:00.000Z',
      createdAt: NOW,
    });
    expect(result.card.details.map((b) => b.text)).toEqual(['Top step']);
  });

  it('returns the problems and leaves the card alone when it cannot finish', () => {
    const draft = card({ title: 'x' });
    const result = finishCard(draft, 'oneTime', fixedClock(NOW));
    expect(result).toEqual({
      ok: false,
      problems: [{ code: 'tabOrDateRequired', field: 'tabId' }],
    });
    expect(draft.status).toBe('draft');
  });
});

describe('cardProblems', () => {
  const codes = (c: Card) => cardProblems(c).map((p) => p.code);

  it('accepts a fresh draft and a well-formed card', () => {
    expect(codes(card())).toEqual([]);
    expect(
      codes(card({ title: 'Vacuum', recurrence: weekly, dueDate: localDate('2026-12-07') })),
    ).toEqual([]);
  });

  it('accepts a remembered area on Today, and flags a broken one (D-182)', () => {
    expect(codes(card({ dayPart: 'evening', dayPlace: 3 }))).toEqual([]);
    expect(codes(card({ dayPart: 'morning' }))).toEqual([]);
    expect(codes(card({ dayPart: 'night' as never }))).toEqual(['invalidDayPart']);
    expect(codes(card({ dayPlace: 2 }))).toEqual(['invalidDayPart']);
  });

  it('accepts a link to the card it follows up, and flags a broken one (D-191)', () => {
    expect(codes(card({ followUpOf: 'card-1' }))).toEqual([]);
    expect(codes(card({ followUpOf: '' }))).toEqual(['invalidFollowUpOf']);
    expect(codes(card({ followUpOf: 7 as never }))).toEqual(['invalidFollowUpOf']);
    const self = card({});
    expect(codes({ ...self, followUpOf: self.id })).toEqual(['invalidFollowUpOf']);
  });

  it('flags an invalid due date', () => {
    expect(codes(card({ dueDate: '2026-02-30' as never }))).toEqual(['invalidDueDate']);
  });

  it('flags an invalid recurrence on any card', () => {
    expect(codes(card({ recurrence: { ...weekly, interval: 0 } }))).toEqual(['invalidRecurrence']);
  });

  it('flags repeated detail block ids', () => {
    const c = ctx();
    const block = checklistItem('a', c);
    expect(codes(card({ details: [block, { ...block, text: 'b' }] }))).toEqual([
      'duplicateBlockId',
    ]);
  });

  it('flags invalid filed and review dates', () => {
    expect(codes(card({ filedOn: '2026-13-01' as never }))).toEqual(['invalidFiledOn']);
    expect(codes(card({ reviewKeptOn: 'x' as never }))).toEqual(['invalidReviewKeptOn']);
    expect(
      codes(card({ filedOn: localDate('2026-12-01'), reviewKeptOn: localDate('2026-12-06') })),
    ).toEqual([]);
  });

  it('flags an invalid metrics reset date', () => {
    expect(codes(card({ metricsResetOn: '2026-02-30' as never }))).toEqual([
      'invalidMetricsResetOn',
    ]);
    expect(codes(card({ metricsResetOn: localDate('2026-12-01') }))).toEqual([]);
  });

  it('flags an invalid moved-from date', () => {
    expect(codes(card({ movedFrom: 'Monday' as never }))).toEqual(['invalidMovedFrom']);
    expect(codes(card({ movedFrom: localDate('2026-12-07') }))).toEqual([]);
  });

  it('flags a done card without a done time and the reverse', () => {
    expect(codes(card({ status: 'done' }))).toEqual(['doneAtMismatch']);
    expect(codes(card({ status: 'active', doneAt: NOW }))).toEqual(['doneAtMismatch']);
    expect(codes(card({ status: 'done', doneAt: NOW }))).toEqual([]);
  });
});

describe('touch', () => {
  it('returns a copy with a new updatedAt', () => {
    const original = card({ title: 'a' });
    const touched = touch(original, fixedClock('2026-12-03T08:00:00Z'));
    expect(touched).not.toBe(original);
    expect(touched.updatedAt).toBe('2026-12-03T08:00:00.000Z');
    expect(original.updatedAt).toBe(NOW);
  });
});
