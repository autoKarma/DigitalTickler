/**
 * Bulk actions on the Cards page (part 7.2b, D-135): what Move, Archive, Restore and Change
 * type do to one card of a selection. Today is Thursday, Dec 3, 2026 (weeks start Sunday).
 */
import { describe, expect, it } from 'vitest';
import { active, CATEGORIES, d, SETTINGS, testCtx } from '../advance/testkit';
import type { Card } from '../model/card';
import { createCustomCategory } from '../model/category';
import type { RecurrenceRule } from '../model/recurrence';
import { createRoutine } from '../model/routine';
import {
  archiveForBulk,
  colorForBulk,
  hasSchedule,
  metricsForBulk,
  moveForBulk,
  restoreForBulk,
  retypeForBulk,
  scheduleConflicts,
  wouldPause,
} from './bulk';

const today = d('2026-12-03');
const ctx = () => testCtx('2026-12-03T12:00:00Z');

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};
const monthly: RecurrenceRule = {
  freq: 'monthly',
  interval: 1,
  monthly: { by: 'dayOfMonth', day: 15 },
  start: d('2026-12-15'),
  end: { type: 'never' },
};

const moved = (result: ReturnType<typeof moveForBulk>): Card => {
  if (!('card' in result)) throw new Error(`left out: ${result.left}`);
  return result.card;
};

describe('moveForBulk', () => {
  it('files a one-time card, an idea and a project in the folder picked', () => {
    for (const categoryId of ['oneTime', 'idea', 'project'] as const) {
      const card = active({ categoryId, tabId: 'someday' });
      const kind = categoryId;
      const after = moved(moveForBulk(card, kind, { tabId: 'fall' }, today, SETTINGS, ctx()));
      expect(after).toMatchObject({ tabId: 'fall', dueDate: null, status: 'active' });
      expect(after.filedOn).toBe(today);
    }
  });

  it('puts a card on a date, or a day tab’s date this week', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'someday' });
    const onDate = moved(
      moveForBulk(card, 'oneTime', { date: d('2027-01-09') }, today, SETTINGS, ctx()),
    );
    expect(onDate).toMatchObject({ dueDate: '2027-01-09', tabId: null });
    const onSat = moved(moveForBulk(card, 'oneTime', { tabId: 'sat' }, today, SETTINGS, ctx()));
    expect(onSat).toMatchObject({ dueDate: '2026-12-05', tabId: null });
  });

  it('puts done and archived cards back in the box, active again', () => {
    const done = active({ categoryId: 'oneTime', status: 'done', doneAt: '2026-12-01T10:00:00Z' });
    const back = moved(moveForBulk(done, 'oneTime', { tabId: 'someday' }, today, SETTINGS, ctx()));
    expect(back).toMatchObject({ status: 'active', doneAt: null, tabId: 'someday' });
    const archived = active({ categoryId: 'idea', status: 'archived', tabId: 'archive' });
    const out = moved(moveForBulk(archived, 'idea', { tabId: 'someday' }, today, SETTINGS, ctx()));
    expect(out).toMatchObject({ status: 'active', tabId: 'someday' });
  });

  it('files a titled draft, and leaves an untitled one out', () => {
    const draft = active({ categoryId: 'oneTime', status: 'draft', title: 'Call Mo' });
    const filed = moved(
      moveForBulk(draft, 'oneTime', { tabId: 'someday' }, today, SETTINGS, ctx()),
    );
    expect(filed.status).toBe('active');
    const blank = active({ categoryId: 'oneTime', status: 'draft', title: '  ' });
    expect(moveForBulk(blank, 'oneTime', { tabId: 'someday' }, today, SETTINGS, ctx())).toEqual({
      left: 'untitled',
    });
  });

  it('leaves daily and recurring cards where they are unless told to pause them', () => {
    const daily = active({ categoryId: 'daily', filedOn: today });
    const recurring = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: d('2026-12-05'),
    });
    expect(moveForBulk(daily, 'daily', { tabId: 'someday' }, today, SETTINGS, ctx())).toEqual({
      left: 'repeating',
    });
    expect(
      moveForBulk(recurring, 'recurring', { tabId: 'someday' }, today, SETTINGS, ctx()),
    ).toEqual({ left: 'repeating' });
  });

  it('pauses daily and recurring cards when told to (D-136)', () => {
    const daily = active({ categoryId: 'daily', filedOn: today });
    const paused = moved(
      moveForBulk(daily, 'daily', { tabId: 'someday' }, today, SETTINGS, ctx(), true),
    );
    expect(paused).toMatchObject({ tabId: 'someday', pauses: [{ from: today, until: null }] });
    const recurring = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: d('2026-12-05'),
    });
    const later = moved(
      moveForBulk(recurring, 'recurring', { date: d('2026-12-20') }, today, SETTINGS, ctx(), true),
    );
    expect(later).toMatchObject({
      dueDate: '2026-12-20',
      pauses: [{ from: today, until: '2026-12-20' }],
    });
  });

  it('a paused card moves without asking: paused till the new day, or back on today', () => {
    const card = active({
      categoryId: 'daily',
      filedOn: d('2026-11-01'),
      tabId: 'someday',
      pauses: [{ from: d('2026-12-01'), until: null }],
    });
    const later = moved(moveForBulk(card, 'daily', { tabId: 'sat' }, today, SETTINGS, ctx()));
    expect(later).toMatchObject({
      dueDate: '2026-12-05',
      pauses: [{ from: '2026-12-01', until: '2026-12-05' }],
    });
    const back = moved(moveForBulk(card, 'daily', { date: today }, today, SETTINGS, ctx()));
    expect(back).toMatchObject({ tabId: null, pauses: [{ from: '2026-12-01', until: today }] });
  });

  it('a repeating card that isn’t paused, moved to today, stays on its schedule', () => {
    const daily = active({ categoryId: 'daily', filedOn: today });
    expect(moveForBulk(daily, 'daily', { date: today }, today, SETTINGS, ctx(), true)).toEqual({
      left: 'repeating',
    });
  });

  it('a subtask card of a project being written stays a draft; one that was done reopens', () => {
    const draftSub = active({ categoryId: 'oneTime', status: 'draft', projectId: 'p' });
    const sub = moved(moveForBulk(draftSub, 'oneTime', { tabId: 'sat' }, today, SETTINGS, ctx()));
    expect(sub).toMatchObject({ status: 'draft', dueDate: '2026-12-05' });
    const doneSub = active({ categoryId: 'oneTime', status: 'done', projectId: 'p' });
    const reopened = moved(
      moveForBulk(doneSub, 'oneTime', { tabId: 'someday' }, today, SETTINGS, ctx()),
    );
    expect(reopened).toMatchObject({ status: 'active', doneAt: null, tabId: 'someday' });
  });

  it('the Archive folder archives the card', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'someday' });
    const after = moved(moveForBulk(card, 'oneTime', { tabId: 'archive' }, today, SETTINGS, ctx()));
    expect(after).toMatchObject({ status: 'archived', tabId: 'archive' });
  });
});

describe('wouldPause', () => {
  it('asks about daily and recurring cards moved to a later day or Someday', () => {
    const daily = active({ categoryId: 'daily', filedOn: today });
    expect(wouldPause(daily, 'daily', { tabId: 'someday' }, today, SETTINGS)).toBe(true);
    expect(wouldPause(daily, 'daily', { tabId: 'sat' }, today, SETTINGS)).toBe(true);
    expect(wouldPause(daily, 'daily', { tabId: 'thu' }, today, SETTINGS)).toBe(false);
    expect(wouldPause(daily, 'daily', { tabId: 'archive' }, today, SETTINGS)).toBe(false);
    const paused = { ...daily, pauses: [{ from: today, until: null }] };
    expect(wouldPause(paused, 'daily', { tabId: 'sat' }, today, SETTINGS)).toBe(false);
    const idea = active({ categoryId: 'idea', tabId: 'someday' });
    expect(wouldPause(idea, 'idea', { tabId: 'fall' }, today, SETTINGS)).toBe(false);
  });
});

describe('archiveForBulk', () => {
  it('archives any card, repeating ones too', () => {
    const recurring = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: d('2026-12-05'),
    });
    const after = archiveForBulk(recurring, today, SETTINGS, ctx());
    expect(after).toMatchObject({ status: 'archived', tabId: 'archive', dueDate: null });
    expect(after?.recurrence).toEqual(weekly);
  });

  it('leaves a card that is already archived alone', () => {
    const card = active({ categoryId: 'idea', status: 'archived', tabId: 'archive' });
    expect(archiveForBulk(card, today, SETTINGS, ctx())).toBeNull();
  });
});

describe('restoreForBulk', () => {
  const archived = (overrides: Partial<Card> & Pick<Card, 'categoryId'>) =>
    active({ status: 'archived', tabId: 'archive', dueDate: null, ...overrides });

  it('a daily card is back every day from today', () => {
    const after = restoreForBulk(
      archived({ categoryId: 'daily' }),
      'daily',
      today,
      SETTINGS,
      ctx(),
    );
    expect(after).toMatchObject({ status: 'active', tabId: null, dueDate: null, filedOn: today });
  });

  it('a recurring card comes up on its next date', () => {
    const card = archived({ categoryId: 'recurring', recurrence: weekly });
    const after = restoreForBulk(card, 'recurring', today, SETTINGS, ctx());
    expect(after).toMatchObject({ status: 'active', tabId: null, dueDate: '2026-12-05' });
  });

  it('a recurring card whose schedule has ended stays archived', () => {
    const ended: RecurrenceRule = { ...weekly, end: { type: 'until', date: d('2026-11-30') } };
    const card = archived({ categoryId: 'recurring', recurrence: ended });
    expect(restoreForBulk(card, 'recurring', today, SETTINGS, ctx())).toBeNull();
  });

  it('other cards go behind Someday', () => {
    for (const categoryId of ['oneTime', 'idea', 'project'] as const) {
      const after = restoreForBulk(archived({ categoryId }), categoryId, today, SETTINGS, ctx());
      expect(after).toMatchObject({ status: 'active', tabId: 'someday', dueDate: null });
    }
  });

  it('a paused card’s pause ends when it is restored', () => {
    const card = archived({
      categoryId: 'daily',
      pauses: [{ from: d('2026-11-20'), until: null }],
    });
    expect(restoreForBulk(card, 'daily', today, SETTINGS, ctx())?.pauses).toEqual([
      { from: '2026-11-20', until: today },
    ]);
  });

  it('a subtask card travels with its project again', () => {
    const card = archived({ categoryId: 'oneTime', projectId: 'p' });
    const after = restoreForBulk(card, 'oneTime', today, SETTINGS, ctx());
    expect(after).toMatchObject({ status: 'active', tabId: null, dueDate: null });
  });

  it('leaves a card that is not archived alone', () => {
    const card = active({ categoryId: 'idea', tabId: 'someday' });
    expect(restoreForBulk(card, 'idea', today, SETTINGS, ctx())).toBeNull();
  });
});

describe('scheduleConflicts and hasSchedule', () => {
  it('lists the cards that already have a schedule', () => {
    const a = active({ categoryId: 'recurring', recurrence: weekly, dueDate: d('2026-12-05') });
    const b = active({ categoryId: 'oneTime', tabId: 'someday' });
    const c = active({ categoryId: 'recurring', recurrence: monthly, dueDate: d('2026-12-15') });
    expect(scheduleConflicts([a, b, c]).map((x) => x.id)).toEqual([a.id, c.id]);
    expect(hasSchedule(a)).toBe(true);
    expect(hasSchedule(b)).toBe(false);
  });

  it('an archived recurring card still has its schedule', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly, status: 'archived' });
    expect(scheduleConflicts([card])).toHaveLength(1);
  });
});

describe('retypeForBulk', () => {
  const retype = (
    card: Card,
    categoryId: string,
    rule: RecurrenceRule | null = null,
    routines = [] as Parameters<typeof retypeForBulk>[0]['routines'],
  ) =>
    retypeForBulk({
      card,
      categoryId,
      categories: CATEGORIES,
      rule,
      routines,
      today,
      settings: SETTINGS,
      ctx: ctx(),
    });

  it('leaves a card that already has the type alone', () => {
    expect(retype(active({ categoryId: 'idea', tabId: 'someday' }), 'idea')).toBeNull();
  });

  it('a one-time card becomes an idea where it is', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'fall' });
    const result = retype(card, 'idea');
    expect(result).toMatchObject({ ok: true, card: { categoryId: 'idea', tabId: 'fall' } });
  });

  it('a one-time card becomes daily: every day from today, its date and folder gone', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-20') });
    const result = retype(card, 'daily');
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'daily', dueDate: null, tabId: null, filedOn: today },
    });
  });

  it('becomes recurring with the rule picked, on its first date', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'someday' });
    const result = retype(card, 'recurring', monthly);
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'recurring', recurrence: monthly, dueDate: '2026-12-15', tabId: null },
    });
  });

  it('a recurring card keeps its own schedule when no rule is given', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly, dueDate: d('2026-12-05') });
    const custom = {
      ...createCustomCategory(
        { name: 'Chores', kind: 'recurring', color: '#336699', order: 9 },
        ctx(),
      ),
      id: 'chores',
    };
    const result = retypeForBulk({
      card,
      categoryId: 'chores',
      categories: [...CATEGORIES, custom],
      rule: null,
      routines: [],
      today,
      settings: SETTINGS,
      ctx: ctx(),
    });
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'chores', recurrence: weekly, dueDate: '2026-12-05' },
    });
  });

  it('a recurring card given a new rule moves to that rule’s first date', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly, dueDate: d('2026-12-05') });
    const custom = {
      ...createCustomCategory(
        { name: 'Chores', kind: 'recurring', color: '#336699', order: 9 },
        ctx(),
      ),
      id: 'chores',
    };
    const result = retypeForBulk({
      card,
      categoryId: 'chores',
      categories: [...CATEGORIES, custom],
      rule: monthly,
      routines: [],
      today,
      settings: SETTINGS,
      ctx: ctx(),
    });
    expect(result).toMatchObject({
      ok: true,
      card: { recurrence: monthly, dueDate: '2026-12-15' },
    });
  });

  it('becoming recurring without any rule is refused', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'someday' });
    expect(retype(card, 'recurring')).toMatchObject({ ok: false });
  });

  it('a recurring card becomes one-time on its next date, its schedule gone', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly, dueDate: d('2026-12-05') });
    const result = retype(card, 'oneTime');
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'oneTime', recurrence: null, dueDate: '2026-12-05' },
    });
  });

  it('a daily card in a routine leaves it when it stops being daily', () => {
    const routine = createRoutine({ name: 'Morning' }, ctx());
    const card = active({ categoryId: 'daily', routineId: routine.id, filedOn: today });
    const withCard = { ...routine, cardIds: [card.id, 'other'] };
    const result = retype(card, 'oneTime', null, [withCard]);
    if (!result?.ok) throw new Error('expected ok');
    expect(result.card).toMatchObject({ routineId: null, tabId: 'someday', status: 'active' });
    expect(result.move.save[0]?.cardIds).toEqual(['other']);
  });

  it('an archived daily card made another daily type keeps its routine', () => {
    const routine = createRoutine({ name: 'Morning' }, ctx());
    const card = active({ categoryId: 'daily', routineId: routine.id, status: 'archived' });
    const custom = {
      ...createCustomCategory({ name: 'Habits', kind: 'daily', color: '#336699', order: 9 }, ctx()),
      id: 'habits',
    };
    const result = retypeForBulk({
      card,
      categoryId: 'habits',
      categories: [...CATEGORIES, custom],
      rule: null,
      routines: [{ ...routine, cardIds: [card.id] }],
      today,
      settings: SETTINGS,
      ctx: ctx(),
    });
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'habits', routineId: routine.id },
    });
  });

  it('an untitled draft just changes type, still a draft', () => {
    const card = active({ categoryId: 'oneTime', status: 'draft', title: '', tabId: 'fall' });
    const result = retype(card, 'idea');
    expect(result).toMatchObject({
      ok: true,
      card: { categoryId: 'idea', status: 'draft', tabId: 'fall' },
    });
  });

  it('a done or archived card changes type and stays done or archived where it was', () => {
    const done = active({ categoryId: 'oneTime', status: 'done', dueDate: d('2026-12-01') });
    expect(retype(done, 'idea')).toMatchObject({
      ok: true,
      card: { categoryId: 'idea', status: 'done', dueDate: '2026-12-01' },
    });
    const archived = active({
      categoryId: 'recurring',
      status: 'archived',
      tabId: 'archive',
      recurrence: weekly,
    });
    expect(retype(archived, 'oneTime')).toMatchObject({
      ok: true,
      card: { categoryId: 'oneTime', status: 'archived', tabId: 'archive', recurrence: null },
    });
    const toRecurring = retype(
      active({ categoryId: 'idea', status: 'archived', tabId: 'archive' }),
      'recurring',
      monthly,
    );
    expect(toRecurring).toMatchObject({
      ok: true,
      card: { status: 'archived', tabId: 'archive', recurrence: monthly },
    });
  });

  it('an unknown type is refused', () => {
    expect(() => retype(active({ categoryId: 'idea' }), 'nope')).toThrow(RangeError);
  });
});

describe('colorForBulk (part 7.2d, D-141)', () => {
  it('gives the card its own color, or back to its type’s color with null', () => {
    const card = active({ categoryId: 'idea' });
    const colored = colorForBulk(card, '#F4B6C2', ctx());
    expect(colored).toMatchObject({ color: '#f4b6c2', updatedAt: '2026-12-03T12:00:00.000Z' });
    expect(colored && colorForBulk(colored, null, ctx())?.color).toBeNull();
  });

  it('null when the card already has that color', () => {
    expect(colorForBulk(active({ categoryId: 'idea' }), null, ctx())).toBeNull();
    const card = { ...active({ categoryId: 'idea' }), color: '#f4b6c2' };
    expect(colorForBulk(card, '#F4B6C2', ctx())).toBeNull();
  });

  it('refuses a color that isn’t a hex color', () => {
    expect(() => colorForBulk(active({ categoryId: 'idea' }), 'pink', ctx())).toThrow(RangeError);
  });
});

describe('metricsForBulk (part 7.2d, D-141)', () => {
  const card = (metrics: Card['metrics'] = null) => ({
    ...active({ categoryId: 'daily' }),
    metrics,
  });

  it('On and Off set the card’s own switch; other overrides stay', () => {
    expect(metricsForBulk(card(), 'daily', 'off', ctx())).toMatchObject({
      metrics: { enabled: false },
      updatedAt: '2026-12-03T12:00:00.000Z',
    });
    expect(metricsForBulk(card({ display: 'percent' }), 'daily', 'on', ctx())).toMatchObject({
      metrics: { display: 'percent', enabled: true },
    });
  });

  const metricsOf = (result: ReturnType<typeof metricsForBulk>) => {
    if (typeof result === 'string') throw new Error(`left: ${result}`);
    return result.metrics;
  };

  it('As in Settings takes the card’s switch away; nothing left is no override', () => {
    expect(metricsOf(metricsForBulk(card({ enabled: false }), 'daily', 'settings', ctx()))).toBe(
      null,
    );
    expect(
      metricsOf(
        metricsForBulk(card({ enabled: true, display: 'percent' }), 'daily', 'settings', ctx()),
      ),
    ).toEqual({ display: 'percent' });
  });

  it('a one-time card has metrics too', () => {
    const oneTime = active({ categoryId: 'oneTime' });
    expect(metricsOf(metricsForBulk(oneTime, 'oneTime', 'off', ctx()))).toEqual({
      enabled: false,
    });
  });

  it('left: an idea or project has no metrics; a card already set that way is unchanged', () => {
    expect(metricsForBulk(active({ categoryId: 'idea' }), 'idea', 'off', ctx())).toBe('noMetrics');
    expect(metricsForBulk(active({ categoryId: 'project' }), 'project', 'on', ctx())).toBe(
      'noMetrics',
    );
    expect(metricsForBulk(card({ enabled: false }), 'daily', 'off', ctx())).toBe('unchanged');
    expect(metricsForBulk(card(), 'daily', 'settings', ctx())).toBe('unchanged');
  });
});
