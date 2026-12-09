import { describe, expect, it } from 'vitest';
import { createCompletion } from '../model/completion';
import type { Card } from '../model/card';
import { createCustomCategory } from '../model/category';
import { CATEGORIES, CLASSIC, MONTHS_ON, SETTINGS, active, d, testCtx } from './testkit';
import {
  condenseTable,
  menuTabs,
  menuFolders,
  MENU_ALWAYS,
  moveFromToday,
  emptyTable,
  rescheduleSkipped,
  tableAfterComplete,
  tableAfterUndo,
  tableAfterSkip,
  type TodayTable,
  tableFor,
  tableSlots,
  todayCards,
} from './today';

// Thursday.
const today = d('2026-12-03');
const ctx = testCtx('2026-12-03T12:00:00Z');

function onToday(cards: Parameters<typeof todayCards>[0]['cards'], records = [] as never[]) {
  return todayCards({ cards, categories: CATEGORIES, records, today, settings: SETTINGS });
}

describe('todayCards', () => {
  it('shows daily cards, cards dated today and overdue cards, and nothing else', () => {
    const daily = active({ categoryId: 'daily' });
    const dueToday = active({ categoryId: 'oneTime', dueDate: today });
    const overdue = active({ categoryId: 'oneTime', dueDate: d('2026-11-30') });
    const tomorrow = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const nextWeek = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const done = active({ categoryId: 'oneTime', dueDate: today, status: 'done' });
    const draft = active({ categoryId: 'oneTime', dueDate: today, status: 'draft' });
    const ids = onToday([daily, dueToday, overdue, tomorrow, nextWeek, done, draft]).map(
      (c) => c.id,
    );
    expect(ids.sort()).toEqual([daily.id, dueToday.id, overdue.id].sort());
  });

  it('shows a card filed by hand behind the Thursday tab', () => {
    const behindTab = active({ categoryId: 'oneTime', tabId: 'thu' });
    expect(onToday([behindTab])).toEqual([behindTab]);
  });

  it('shows one-time cards still waiting for a new date', () => {
    const waiting = active({ categoryId: 'oneTime', tabId: 'nextWeek', needsReschedule: true });
    expect(onToday([waiting])).toEqual([waiting]);
  });

  it('hides a daily card once it has an outcome for today, but not one from yesterday', () => {
    const doneToday = active({ categoryId: 'daily' });
    const doneYesterday = active({ categoryId: 'daily' });
    const records = [
      createCompletion({ cardId: doneToday.id, date: today, outcome: 'skipped' }, ctx),
      createCompletion(
        { cardId: doneYesterday.id, date: d('2026-12-02'), outcome: 'completed' },
        ctx,
      ),
    ];
    const cards = todayCards({
      cards: [doneToday, doneYesterday],
      categories: CATEGORIES,
      records,
      today,
      settings: SETTINGS,
    });
    expect(cards).toEqual([doneYesterday]);
  });

  it('orders daily, recurring, one-time, project, then idea cards, oldest first within each', () => {
    const idea = active({ categoryId: 'idea', dueDate: today });
    const project = active({ categoryId: 'project', dueDate: today });
    const later = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-02T13:00:00.000Z',
    };
    const earlier = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T09:00:00.000Z',
    };
    const recurring = active({
      categoryId: 'recurring',
      dueDate: today,
      recurrence: { freq: 'daily', interval: 1, start: today, end: { type: 'never' } },
    });
    const daily = active({ categoryId: 'daily' });
    expect(onToday([idea, project, later, earlier, recurring, daily])).toEqual([
      daily,
      recurring,
      earlier,
      later,
      project,
      idea,
    ]);
  });

  it('orders custom categories by the kind they behave like', () => {
    const errands = createCustomCategory(
      { name: 'Errands', kind: 'oneTime', color: '#ffeedd', order: 10 },
      ctx,
    );
    const errand = active({ categoryId: errands.id, dueDate: today });
    const daily = active({ categoryId: 'daily' });
    const cards = todayCards({
      cards: [errand, daily],
      categories: [...CATEGORIES, errands],
      records: [],
      today,
      settings: SETTINGS,
    });
    expect(cards).toEqual([daily, errand]);
  });

  it('leaves out cards whose category no longer exists', () => {
    expect(onToday([active({ categoryId: 'gone', dueDate: today })])).toEqual([]);
  });
});

describe('tableSlots', () => {
  it('puts each gap where its card was, in the same order as the cards', () => {
    const a = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T01:00:00.000Z',
    };
    const b = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T02:00:00.000Z',
    };
    const c = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T03:00:00.000Z',
    };
    const doneB = { ...b, status: 'done' as const };
    const slots = tableSlots([a, c], [doneB], CATEGORIES);
    expect(slots).toEqual([
      { card: a, gap: false },
      { card: doneB, gap: true },
      { card: c, gap: false },
    ]);
  });

  it('places a daily card’s gap with the daily cards', () => {
    const oneTime = active({ categoryId: 'oneTime', dueDate: today });
    const daily = active({ categoryId: 'daily' });
    expect(tableSlots([oneTime], [daily], CATEGORIES).map((s) => s.gap)).toEqual([true, false]);
  });

  it('never shows a card both as a gap and on the table', () => {
    const a = active({ categoryId: 'oneTime', dueDate: today });
    expect(tableSlots([a], [a], CATEGORIES)).toEqual([{ card: a, gap: false }]);
  });
  describe('in morning, afternoon and evening (D-182)', () => {
    const at = (hour: number) => `2026-12-01T${String(hour).padStart(2, '0')}:00:00.000Z`;
    const daily = (title: string, hour: number, more: Partial<Card> = {}) => ({
      ...active({ categoryId: 'daily', title }),
      createdAt: at(hour),
      ...more,
    });
    const oneTime = (title: string, hour: number) => ({
      ...active({ categoryId: 'oneTime', dueDate: today, title }),
      createdAt: at(hour),
    });
    const titles = (slots: ReturnType<typeof tableSlots>) => slots.map((s) => s.card.title);

    it('keeps the old order while nothing has been moved: all in the middle area', () => {
      const cards = [oneTime('Pay rent', 1), daily('Stretch', 2), daily('Bed', 3)];
      expect(titles(tableSlots(cards, [], CATEGORIES))).toEqual(['Stretch', 'Bed', 'Pay rent']);
    });

    it('lays cards out by area, and by place inside an area', () => {
      const cards = [
        daily('Dishes', 1, { dayPart: 'evening', dayPlace: 1 }),
        daily('Bed', 2, { dayPart: 'morning', dayPlace: 2 }),
        daily('Stretch', 3, { dayPart: 'morning', dayPlace: 1 }),
        oneTime('Pay rent', 4),
      ];
      expect(titles(tableSlots(cards, [], CATEGORIES))).toEqual([
        'Stretch',
        'Bed',
        'Pay rent',
        'Dishes',
      ]);
    });

    it('puts a card with no place yet at the end of its area', () => {
      const cards = [
        daily('Bed', 1),
        daily('Stretch', 2, { dayPart: 'afternoon', dayPlace: 1 }),
        daily('Walk', 3, { dayPart: 'afternoon' }),
      ];
      expect(titles(tableSlots(cards, [], CATEGORIES))).toEqual(['Stretch', 'Bed', 'Walk']);
    });

    it('uses today’s moves for one-time cards; a remembered spot on one counts for nothing', () => {
      const rent = oneTime('Pay rent', 1);
      const mail = { ...oneTime('Mail', 2), dayPart: 'morning' as const, dayPlace: 1 };
      const placed = { [rent.id]: { part: 'morning' as const, place: 1 } };
      expect(titles(tableSlots([mail, rent], [], CATEGORIES, placed))).toEqual([
        'Pay rent',
        'Mail',
      ]);
    });

    it('keeps a gap in its area, at its place', () => {
      const bed = daily('Bed', 1, { dayPart: 'morning', dayPlace: 1 });
      const stretch = daily('Stretch', 2, { dayPart: 'morning', dayPlace: 2 });
      const dishes = daily('Dishes', 3, { dayPart: 'evening', dayPlace: 1 });
      const slots = tableSlots([stretch, dishes], [bed], CATEGORIES);
      expect(slots.map((s) => [s.card.title, s.gap])).toEqual([
        ['Bed', true],
        ['Stretch', false],
        ['Dishes', false],
      ]);
    });
  });
});

describe('the table of the day', () => {
  const t = (gaps: string[], done: string[], skipped: string[] = []) => ({
    date: today,
    gaps,
    done,
    skipped,
    finished: {},
    placed: {},
  });

  it('starts empty, and starts again on a new day', () => {
    expect(tableFor(null, today)).toEqual(emptyTable(today));
    const yesterday = { ...t(['a'], ['a']), date: d('2026-12-02') };
    expect(tableFor(yesterday, today)).toEqual(t([], []));
    const sameDay = t(['a'], ['a'], ['b']);
    expect(tableFor(sameDay, today)).toBe(sameDay);
  });

  it('reads a table stored before the areas on Today with nothing moved yet (D-182)', () => {
    const old: Partial<TodayTable> = t(['a'], ['a'], ['b']);
    delete old.placed;
    expect(tableFor(old as TodayTable, today)).toEqual(t(['a'], ['a'], ['b']));
    const moved = { ...t([], []), placed: { a: { part: 'evening' as const, place: 1 } } };
    expect(tableFor(moved, today)).toBe(moved);
    expect(tableFor({ ...moved, date: d('2026-12-02') }, today).placed).toEqual({});
  });

  it('keeps today’s moves through completing, skipping, undoing and condensing (D-182)', () => {
    const placed = { a: { part: 'morning' as const, place: 1 } };
    let table: TodayTable = { ...t([], []), placed };
    table = tableAfterComplete(table, 'a', true);
    expect(table.placed).toEqual(placed);
    table = tableAfterSkip(table, 'b');
    expect(condenseTable(tableAfterUndo(table, 'a')).placed).toEqual(placed);
  });

  it('reads a table stored before the skipped pile with an empty one (D-100)', () => {
    const old = { date: today, gaps: ['a'], done: ['a'] } as unknown as TodayTable;
    expect(tableFor(old, today)).toEqual(t(['a'], ['a']));
  });

  it('upgrades finished copies saved by an older version, so the Finished today sheet can read them', () => {
    const card = active({ categoryId: 'daily' });
    const old: Record<string, unknown> = { ...card };
    delete old.pauses;
    delete old.color;
    const stored = {
      ...t([], [card.id]),
      finished: { [card.id]: { before: old as unknown as Card, added: [], replaced: [] } },
    };
    const table = tableFor(stored, today);
    expect(table.finished[card.id]?.before.pauses).toEqual([]);
    expect(table.finished[card.id]?.before.color).toBeNull();
    expect(table.done).toEqual([card.id]);
  });

  it('drops finished copies it cannot read; their cards stay on the piles, without Put back', () => {
    const good = active({ categoryId: 'oneTime' });
    const stored = {
      ...t([], ['broken', 'bad-date', good.id]),
      finished: {
        broken: { before: null as unknown as Card, added: [], replaced: [] },
        'bad-date': {
          before: { ...good, id: 'bad-date', dueDate: 'soon' } as unknown as Card,
          added: [],
          replaced: [],
        },
        [good.id]: { before: good, added: [], replaced: [] },
      },
    };
    const table = tableFor(stored, today);
    expect(Object.keys(table.finished)).toEqual([good.id]);
    expect(table.done).toEqual(['broken', 'bad-date', good.id]);
  });

  it('keeps a current table as it is', () => {
    const card = active({ categoryId: 'oneTime' });
    const stored = {
      ...t([], [card.id]),
      finished: { [card.id]: { before: card, added: [], replaced: [] } },
    };
    expect(tableFor(stored, today)).toBe(stored);
  });

  it('adds a completed card to the pile, with a gap unless asked not to', () => {
    const table = tableAfterComplete(emptyTable(today), 'a', true);
    expect(table).toEqual(t(['a'], ['a']));
    expect(tableAfterComplete(table, 'b', false)).toEqual(t(['a'], ['a', 'b']));
    // The same card twice (e.g. complete, undo, complete) is listed once.
    expect(tableAfterComplete(table, 'a', true)).toEqual(table);
  });

  it('adds a skipped card to the skipped pile, with how to put it back', () => {
    const before = active({ categoryId: 'daily' });
    const finished = { before, added: [], replaced: [] };
    const table = tableAfterSkip(emptyTable(today), before.id, finished);
    expect(table).toEqual({ ...t([], [], [before.id]), finished: { [before.id]: finished } });
    expect(tableAfterSkip(table, before.id).skipped).toEqual([before.id]);
    // Done after all (a moved card done on its new day is a different day; still, one pile).
    expect(tableAfterComplete(table, before.id, false).skipped).toEqual([]);
  });

  it('takes a card back off its pile and closes its gap on Undo', () => {
    const table = tableAfterSkip(
      tableAfterComplete(tableAfterComplete(emptyTable(today), 'a', true), 'b', true),
      's',
    );
    expect(tableAfterUndo(table, 'a')).toEqual(t(['b'], ['b'], ['s']));
    expect(tableAfterUndo(table, 's')).toEqual(t(['a', 'b'], ['a', 'b']));
  });

  it('condenses: the gaps close and the piles stay', () => {
    const table = tableAfterSkip(tableAfterComplete(emptyTable(today), 'a', true), 's');
    expect(condenseTable(table)).toEqual(t([], ['a'], ['s']));
  });
});

describe('rescheduleSkipped', () => {
  const card = () => active({ categoryId: 'oneTime', dueDate: today });

  it('records a skip for today and files the card on the new date', () => {
    const before = card();
    const { card: after, records } = rescheduleSkipped(
      before,
      'oneTime',
      { date: d('2026-12-08') },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({
      dueDate: '2026-12-08',
      tabId: null,
      needsReschedule: false,
      filedOn: today,
      status: 'active',
    });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ cardId: before.id, date: today, outcome: 'skipped' });
  });

  it('files the card undated behind a range tab', () => {
    const { card: after } = rescheduleSkipped(
      card(),
      'oneTime',
      { tabId: 'nextWeek' },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({ dueDate: null, tabId: 'nextWeek', needsReschedule: false });
  });

  it("fills in a day tab's date", () => {
    const { card: after } = rescheduleSkipped(
      card(),
      'oneTime',
      { tabId: 'sat' },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({ dueDate: '2026-12-05', tabId: null });
  });

  it('refuses to put the card back on today', () => {
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { date: today }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { date: d('2026-12-01') }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { tabId: 'thu' }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
  });

  it('only reschedules one-time cards', () => {
    const daily = active({ categoryId: 'daily' });
    expect(() =>
      rescheduleSkipped(daily, 'daily', { tabId: 'nextWeek' }, today, SETTINGS, ctx),
    ).toThrow();
  });
});

describe('moveFromToday (drag to a folder, D-083)', () => {
  const weekly = {
    freq: 'weekly' as const,
    interval: 1,
    byWeekday: [4 as const],
    start: d('2026-11-05'),
    end: { type: 'never' as const },
  };

  it('skips a daily card for today only, wherever it is dropped', () => {
    const daily = active({ categoryId: 'daily' });
    const { card, records } = moveFromToday(daily, 'daily', { tabId: 'sat' }, today, SETTINGS, ctx);
    expect(card).toEqual(daily);
    expect(records.map((r) => [r.date, r.outcome])).toEqual([[today, 'skipped']]);
  });

  it('skips a recurring card and moves just this occurrence', () => {
    const recurring = active({ categoryId: 'recurring', recurrence: weekly, dueDate: today });
    const { card, records } = moveFromToday(
      recurring,
      'recurring',
      { tabId: 'sat' },
      today,
      SETTINGS,
      ctx,
    );
    expect(card).toMatchObject({ dueDate: '2026-12-05', recurrence: weekly, tabId: null });
    expect(records.map((r) => [r.date, r.outcome])).toEqual([[today, 'skipped']]);
  });

  it('moves a recurring occurrence to the first day of a range tab, or to a date', () => {
    const recurring = active({ categoryId: 'recurring', recurrence: weekly, dueDate: today });
    expect(
      moveFromToday(recurring, 'recurring', { tabId: 'nextWeek' }, today, SETTINGS, ctx).card
        .dueDate,
    ).toBe('2026-12-10');
    expect(
      moveFromToday(recurring, 'recurring', { date: d('2026-12-20') }, today, SETTINGS, ctx).card
        .dueDate,
    ).toBe('2026-12-20');
  });

  it('records an overdue recurring occurrence on its own date', () => {
    const recurring = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: d('2026-11-26'),
    });
    const { records } = moveFromToday(
      recurring,
      'recurring',
      { tabId: 'fri' },
      today,
      SETTINGS,
      ctx,
    );
    expect(records[0]?.date).toBe('2026-11-26');
  });

  it('refuses a recurring card on a tab with no dates', () => {
    const recurring = active({ categoryId: 'recurring', recurrence: weekly, dueDate: today });
    expect(() =>
      // With month tabs on, season tabs hold cards filed by hand only.
      moveFromToday(recurring, 'recurring', { tabId: 'spring' }, today, MONTHS_ON, ctx),
    ).toThrow(RangeError);
  });

  it('skips a one-time card and files it there', () => {
    const oneTime = active({ categoryId: 'oneTime', dueDate: today });
    const { card, records } = moveFromToday(
      oneTime,
      'oneTime',
      { tabId: 'nextWeek' },
      today,
      SETTINGS,
      ctx,
    );
    expect(card).toMatchObject({ tabId: 'nextWeek', dueDate: null });
    expect(records.map((r) => r.outcome)).toEqual(['skipped']);
  });

  it('moves ideas and projects without a skip', () => {
    const project = active({ categoryId: 'project', dueDate: today });
    const { card, records } = moveFromToday(
      project,
      'project',
      { tabId: 'someday' },
      today,
      SETTINGS,
      ctx,
    );
    expect(card).toMatchObject({ tabId: 'someday', dueDate: null, status: 'active' });
    expect(records).toEqual([]);
  });

  it('never puts a card back on today', () => {
    const project = active({ categoryId: 'project', dueDate: today });
    expect(() => moveFromToday(project, 'project', { tabId: 'thu' }, today, SETTINGS, ctx)).toThrow(
      RangeError,
    );
    const recurring = active({ categoryId: 'recurring', recurrence: weekly, dueDate: today });
    expect(() =>
      moveFromToday(recurring, 'recurring', { date: today }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
  });
});

describe('menuFolders with more fixed folders (a subtask also offers today, 6.3a)', () => {
  it('always keeps that many', () => {
    const tabs = menuTabs('oneTime', today, SETTINGS);
    expect(menuFolders(tabs, 3).folders).toHaveLength(MENU_ALWAYS);
    expect(menuFolders(tabs, 3, MENU_ALWAYS + 1).folders).toHaveLength(MENU_ALWAYS + 1);
  });
});

describe('menuTabs (the slide-out folders, D-083)', () => {
  it('lists the other six days from tomorrow, then Next week, This month and the rest', () => {
    expect(menuTabs('oneTime', today, SETTINGS).map((t) => t.id)).toEqual([
      'fri',
      'sat',
      'sun',
      'mon',
      'tue',
      'wed',
      'nextWeek',
      'thisMonth',
      'nextMonth',
      'winter',
      'spring',
      'summer',
      'fall',
      'someday',
    ]);
  });

  it('in Classic, lists the coming days, then the months and Someday, without empty days (D-172)', () => {
    const ids = menuTabs('oneTime', d('2026-04-14'), CLASSIC).map((t) => t.id);
    expect(ids.slice(0, 3)).toEqual(['d15', 'd16', 'd17']);
    expect(ids.slice(15, 18)).toEqual(['d30', 'd1', 'd2']);
    expect(ids.slice(28, 31)).toEqual(['d13', 'may', 'jun']);
    expect(ids.at(-2)).toBe('apr');
    expect(ids.at(-1)).toBe('someday');
    expect(ids).not.toContain('d14');
    expect(ids).not.toContain('d31');
    expect(ids).not.toContain('archive');
  });

  it('lists month tabs in date order when they are on', () => {
    const ids = menuTabs('oneTime', today, MONTHS_ON).map((t) => t.id);
    expect(ids.slice(8, 12)).toEqual(['nextMonth', 'feb', 'mar', 'apr']);
    expect(ids).not.toContain('archive');
  });

  it('offers recurring cards only folders with dates', () => {
    const ids = menuTabs('recurring', today, MONTHS_ON).map((t) => t.id);
    expect(ids).not.toContain('spring');
    expect(menuTabs('oneTime', today, MONTHS_ON).map((t) => t.id)).toContain('spring');
    expect(ids.slice(0, 8)).toEqual([
      'fri',
      'sat',
      'sun',
      'mon',
      'tue',
      'wed',
      'nextWeek',
      'thisMonth',
    ]);
  });
});

describe('menuFolders (what fits in the menu; Someday is pinned for every card, D-115, D-160)', () => {
  const all = menuTabs('oneTime', today, SETTINGS);
  const ids = (tabs: readonly { id: string }[]) => tabs.map((t) => t.id);
  const withoutSomeday = all.filter((t) => t.id !== 'someday');

  it('shows as many folders as fit, never fewer than the days, Next week and This month', () => {
    const shown = (fits: number) => menuFolders(withoutSomeday, fits);
    expect(ids(shown(10).folders)).toEqual(ids(withoutSomeday.slice(0, 10)));
    expect(ids(shown(3).folders)).toEqual(ids(withoutSomeday.slice(0, 8)));
    expect(ids(shown(99).folders)).toEqual(ids(withoutSomeday));
  });

  it('pins Someday below the list, whatever fits', () => {
    for (const fits of [2, 8, 10, 99]) {
      const { folders, pinned } = menuFolders(all, fits);
      expect(pinned?.id).toBe('someday');
      expect(ids(folders)).not.toContain('someday');
      expect(ids(folders)).toEqual(ids(withoutSomeday.slice(0, Math.max(8, fits))));
    }
  });

  it('pins Someday for recurring cards too, which are offered it', () => {
    const recurring = menuTabs('recurring', today, SETTINGS);
    expect(menuFolders(recurring, 10).pinned?.id).toBe('someday');
  });

  it('pins nothing when Someday is not offered', () => {
    expect(menuFolders(withoutSomeday, 9)).toEqual({
      folders: withoutSomeday.slice(0, 9),
      pinned: null,
    });
  });
});
