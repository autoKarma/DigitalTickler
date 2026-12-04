import { describe, expect, it } from 'vitest';
import { createRoutine, type Card, type Routine } from '../model';
import { groupByRoutine } from './routineGroups';
import { active, testCtx } from './testkit';

function routine(name: string, cardIds: string[]): Routine {
  return { ...createRoutine({ name, cardIds }, testCtx()), id: `routine-${name}` };
}

const daily = (routineId: string | null = null): Card => ({
  ...active({ categoryId: 'daily' }),
  routineId,
});

/** Catch-up items carry their card (part 5.4). */
const item = (card: Card, date = '2026-12-02') => ({ card, date });

describe('groupByRoutine', () => {
  it('keeps cards outside routines in the order given', () => {
    const a = item(daily());
    const b = item(active({ categoryId: 'oneTime' }));
    expect(groupByRoutine([a, b], (i) => i.card, [])).toEqual([
      { kind: 'card', value: a },
      { kind: 'card', value: b },
    ]);
  });

  it('gathers a routine’s items into one entry, in the routine’s order', () => {
    const x = daily('routine-Morning');
    const y = daily('routine-Morning');
    const morning = routine('Morning', [y.id, x.id]);
    const [ix, iy] = [item(x), item(y)];
    expect(groupByRoutine([ix, iy], (i) => i.card, [morning])).toEqual([
      { kind: 'routine', routine: morning, items: [iy, ix] },
    ]);
  });

  it('puts the routine where its first item was, among the other cards', () => {
    const loose1 = item(daily());
    const x = item(daily('routine-Morning'));
    const loose2 = item(daily());
    const y = item(daily('routine-Morning'));
    const morning = routine('Morning', [x.card.id, y.card.id]);
    expect(
      groupByRoutine([loose1, x, loose2, y], (i) => i.card, [morning]).map((e) =>
        e.kind === 'card' ? e.value.card.id : e.routine.name,
      ),
    ).toEqual([loose1.card.id, 'Morning', loose2.card.id]);
  });

  it('a card whose routine is gone stays on its own; an item not in the list goes last', () => {
    const orphan = item(daily('deleted'));
    const stray = item(daily('routine-Morning'));
    const listed = item(daily('routine-Morning'));
    const morning = routine('Morning', [listed.card.id]);
    expect(groupByRoutine([orphan, stray, listed], (i) => i.card, [morning])).toEqual([
      { kind: 'card', value: orphan },
      { kind: 'routine', routine: morning, items: [listed, stray] },
    ]);
  });
});
