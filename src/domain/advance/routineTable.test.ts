import { describe, expect, it } from 'vitest';
import { createRoutine, type Card, type Routine } from '../model';
import { routineCapacity, routineSpan, tableEntries } from './routineTable';
import { CATEGORIES, active, testCtx } from './testkit';
import type { TableSlot } from './today';

const at = (hour: number) => `2026-12-01T${String(hour).padStart(2, '0')}:00:00.000Z`;

function card(categoryId: string, hour: number, overrides: Partial<Card> = {}): Card {
  return { ...active({ categoryId }), createdAt: at(hour), ...overrides };
}

function routine(name: string, hour: number, cardIds: string[]): Routine {
  return {
    ...createRoutine({ name, cardIds }, testCtx()),
    id: `routine-${name}`,
    createdAt: at(hour),
  };
}

const slot = (c: Card, gap = false): TableSlot => ({ card: c, gap });

describe('tableEntries', () => {
  it('places a routine in its remembered area and spot, among the cards (D-182)', () => {
    const stretch = card('daily', 1, { dayPart: 'morning', dayPlace: 2 });
    const rent = card('oneTime', 2);
    const member = card('daily', 3);
    const morning = { ...routine('Up', 9, [member.id]), dayPart: 'morning' as const, dayPlace: 1 };
    const entries = tableEntries(
      [stretch, rent, { ...member, routineId: morning.id }].map((c) => slot(c)),
      [morning],
      CATEGORIES,
    );
    expect(entries.map((e) => (e.kind === 'routine' ? e.routine.name : e.card.id))).toEqual([
      'Up',
      stretch.id,
      rent.id,
    ]);
  });

  it('uses today’s moves (D-182)', () => {
    const rent = card('oneTime', 1);
    const bed = card('daily', 2);
    const entries = tableEntries([slot(bed), slot(rent)], [], CATEGORIES, {
      [rent.id]: { part: 'morning', place: 1 },
    });
    expect(entries.map((e) => (e.kind === 'card' ? e.card.id : ''))).toEqual([rent.id, bed.id]);
  });

  it('gathers a routine’s cards into one entry, in the routine’s order', () => {
    const a = card('daily', 1);
    const b = card('daily', 2);
    const morning = routine('Morning', 5, [b.id, a.id]);
    const linked = [a, b].map((c) => ({ ...c, routineId: morning.id }));
    const entries = tableEntries(
      linked.map((c) => slot(c)),
      [morning],
      CATEGORIES,
    );
    expect(entries).toEqual([
      { kind: 'routine', routine: morning, items: [linked[1], linked[0]], gap: false },
    ]);
  });

  it('places a routine among the daily cards by when the routine was made', () => {
    const early = card('daily', 1);
    const late = card('daily', 9);
    const member = card('daily', 10);
    const oneTime = card('oneTime', 0);
    const morning = routine('Morning', 5, [member.id]);
    const entries = tableEntries(
      [early, late, { ...member, routineId: morning.id }, oneTime].map((c) => slot(c)),
      [morning],
      CATEGORIES,
    );
    expect(entries.map((e) => (e.kind === 'card' ? e.card.id : e.routine.name))).toEqual([
      early.id,
      'Morning',
      late.id,
      oneTime.id,
    ]);
  });

  it('keeps a routine where it is while its items are ticked off', () => {
    const a = card('daily', 1);
    const b = card('daily', 2);
    const morning = routine('Morning', 5, [a.id, b.id]);
    const [ma, mb] = [a, b].map((c) => ({ ...c, routineId: morning.id })) as [Card, Card];
    const other = card('daily', 3);
    const entries = tableEntries([slot(ma, true), slot(other), slot(mb)], [morning], CATEGORIES);
    expect(entries).toEqual([
      { kind: 'card', card: other, gap: false },
      { kind: 'routine', routine: morning, items: [mb], gap: false },
    ]);
  });

  it('leaves one gap for a routine once all its items are done', () => {
    const a = card('daily', 1);
    const b = card('daily', 2);
    const morning = routine('Morning', 5, [a.id, b.id]);
    const linked = [a, b].map((c) => slot({ ...c, routineId: morning.id }, true));
    expect(tableEntries(linked, [morning], CATEGORIES)).toEqual([
      { kind: 'routine', routine: morning, items: [], gap: true },
    ]);
  });

  it('shows a card whose routine is gone as a card of its own', () => {
    const lost = card('daily', 1, { routineId: 'gone' });
    expect(tableEntries([slot(lost)], [], CATEGORIES)).toEqual([
      { kind: 'card', card: lost, gap: false },
    ]);
  });

  it('keeps cards in a routine that aren’t in its list at the end (a data slip)', () => {
    const a = card('daily', 1);
    const b = card('daily', 2);
    const morning = routine('Morning', 5, [a.id]);
    const linked = [a, b].map((c) => ({ ...c, routineId: morning.id }));
    const [entry] = tableEntries(
      linked.map((c) => slot(c)),
      [morning],
      CATEGORIES,
    );
    expect(entry?.kind === 'routine' && entry.items.map((c) => c.id)).toEqual([a.id, b.id]);
  });
});

describe('routineCapacity', () => {
  // A slot 100 px tall, 12 px gaps, 40 px of title and metrics, 20 px lines.
  const size = { slotHeight: 100, gap: 12, chrome: 40, lineHeight: 20 };

  it('counts the lines that fit in one, two and three slots', () => {
    // 60 px → 3 lines; 212 − 40 = 172 → 8; 324 − 40 = 284 → 14.
    expect(routineCapacity(size)).toEqual([3, 8, 14]);
  });

  it('fits at least one line, even on a tiny card', () => {
    expect(routineCapacity({ ...size, slotHeight: 30 })[0]).toBe(1);
  });

  it('fits fewer lines with bigger text', () => {
    expect(routineCapacity({ ...size, lineHeight: 30 })).toEqual([2, 5, 9]);
  });
});

describe('routineSpan', () => {
  const capacity = [3, 8, 14] as const;

  it('takes the fewest whole slots that show every item', () => {
    expect(routineSpan(0, capacity)).toBe(1);
    expect(routineSpan(3, capacity)).toBe(1);
    expect(routineSpan(4, capacity)).toBe(2);
    expect(routineSpan(8, capacity)).toBe(2);
    expect(routineSpan(9, capacity)).toBe(3);
  });

  it('stops at three slots; the list scrolls beyond that', () => {
    expect(routineSpan(40, capacity)).toBe(3);
  });

  it('shrinks back as items are ticked off', () => {
    expect([12, 7, 2].map((n) => routineSpan(n, capacity))).toEqual([3, 2, 1]);
  });
});
