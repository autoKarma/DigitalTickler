import { describe, expect, it } from 'vitest';
import { createRoutine, type Routine } from '../model';
import { applyArrangement, arrange, type TableItem } from './arrangeTable';
import { CATEGORIES, active, d, testCtx } from './testkit';
import { emptyTable } from './today';

const items: TableItem[] = [
  { id: 'm1', part: 'morning' },
  { id: 'm2', part: 'morning' },
  { id: 'a1', part: 'afternoon' },
  { id: 'a2', part: 'afternoon' },
  { id: 'a3', part: 'afternoon' },
  { id: 'e1', part: 'evening' },
];

const order = (changes: ReturnType<typeof arrange>) =>
  changes.map((c) => `${c.id}:${c.spot.part}:${String(c.spot.place)}`);

describe('arrange (D-182)', () => {
  it('puts a card at the spot it is dropped, and numbers that area again', () => {
    expect(order(arrange(items, 'a3', 'morning', 1))).toEqual([
      'm1:morning:1',
      'a3:morning:2',
      'm2:morning:3',
    ]);
  });

  it('goes at the end of the area without a spot, or past the end', () => {
    expect(order(arrange(items, 'm1', 'evening'))).toEqual(['e1:evening:1', 'm1:evening:2']);
    expect(order(arrange(items, 'm1', 'evening', 9))).toEqual(['e1:evening:1', 'm1:evening:2']);
    expect(order(arrange(items, 'm1', 'evening', -1))).toEqual(['m1:evening:1', 'e1:evening:2']);
  });

  it('moves a card inside its own area', () => {
    expect(order(arrange(items, 'a3', 'afternoon', 0))).toEqual([
      'a3:afternoon:1',
      'a1:afternoon:2',
      'a2:afternoon:3',
    ]);
    expect(order(arrange(items, 'a1', 'afternoon'))).toEqual([
      'a2:afternoon:1',
      'a3:afternoon:2',
      'a1:afternoon:3',
    ]);
  });

  it('fills an empty area', () => {
    expect(order(arrange(items.slice(0, 5), 'a1', 'evening'))).toEqual(['a1:evening:1']);
  });
});

describe('applyArrangement (D-182)', () => {
  const ctx = testCtx('2026-12-03T12:00:00Z');
  const daily = active({ categoryId: 'daily' });
  const weekly = active({ categoryId: 'recurring', dayPart: 'evening', dayPlace: 1 });
  const oneTime = active({ categoryId: 'oneTime', dueDate: d('2026-12-03') });
  const idea = active({ categoryId: 'idea', dueDate: d('2026-12-03') });
  const routine: Routine = createRoutine({ name: 'Up and dressed' }, ctx);
  const state = {
    cards: [daily, weekly, oneTime, idea],
    routines: [routine],
    categories: CATEGORIES,
    table: emptyTable(d('2026-12-03')),
    clock: ctx.clock,
  };

  it('keeps the spot on daily and recurring cards and routines, for next time', () => {
    const result = applyArrangement(
      [
        { id: routine.id, spot: { part: 'morning', place: 1 } },
        { id: daily.id, spot: { part: 'morning', place: 2 } },
        { id: weekly.id, spot: { part: 'morning', place: 3 } },
      ],
      state,
    );
    expect(result.routines).toEqual([
      { ...routine, dayPart: 'morning', dayPlace: 1, updatedAt: '2026-12-03T12:00:00.000Z' },
    ]);
    expect(result.cards.map((c) => [c.id, c.dayPart, c.dayPlace, c.updatedAt])).toEqual([
      [daily.id, 'morning', 2, '2026-12-03T12:00:00.000Z'],
      [weekly.id, 'morning', 3, '2026-12-03T12:00:00.000Z'],
    ]);
    expect(result.table.placed).toEqual({});
  });

  it('keeps the spot of one-time cards, ideas and projects on today’s table only', () => {
    const result = applyArrangement(
      [
        { id: oneTime.id, spot: { part: 'evening', place: 1 } },
        { id: idea.id, spot: { part: 'evening', place: 2 } },
      ],
      state,
    );
    expect(result.cards).toEqual([]);
    expect(result.table.placed).toEqual({
      [oneTime.id]: { part: 'evening', place: 1 },
      [idea.id]: { part: 'evening', place: 2 },
    });
  });

  it('leaves out what didn’t change, and clears a stale move of a card that remembers', () => {
    const result = applyArrangement([{ id: weekly.id, spot: { part: 'evening', place: 1 } }], {
      ...state,
      table: { ...state.table, placed: { [weekly.id]: { part: 'morning', place: 4 } } },
    });
    expect(result.cards).toEqual([]);
    expect(result.table.placed).toEqual({});
  });

  it('keeps an unknown id (a gap whose card has gone) on today’s table', () => {
    expect(
      applyArrangement([{ id: 'gone', spot: { part: 'morning', place: 1 } }], state).table.placed,
    ).toEqual({ gone: { part: 'morning', place: 1 } });
  });
});
