import { describe, expect, it } from 'vitest';
import { createRoutine, type Card, type Routine } from '../model';
import { pileEntries } from './routinePile';
import { active, testCtx } from './testkit';

function routine(name: string, cardIds: string[]): Routine {
  return { ...createRoutine({ name, cardIds }, testCtx()), id: `routine-${name}` };
}

function daily(routineId: string | null = null): Card {
  return { ...active({ categoryId: 'daily' }), routineId };
}

describe('pileEntries', () => {
  it('keeps cards outside routines as they are, oldest first', () => {
    const a = daily();
    const b = active({ categoryId: 'oneTime' });
    expect(pileEntries([a, b], [])).toEqual([
      { kind: 'card', card: a },
      { kind: 'card', card: b },
    ]);
  });

  it('stacks a routine’s items under one routine entry, in the order they were finished', () => {
    const morning = routine('Morning', ['x', 'y', 'z']);
    const a = daily(morning.id);
    const b = daily(morning.id);
    expect(pileEntries([b, a], [morning])).toEqual([
      { kind: 'routine', routine: morning, cards: [b, a] },
    ]);
  });

  it('the stack sits where its latest item was finished, so it comes to the top as items are added', () => {
    const morning = routine('Morning', []);
    const first = daily(morning.id);
    const other = daily();
    const second = daily(morning.id);
    expect(pileEntries([first, other, second], [morning])).toEqual([
      { kind: 'card', card: other },
      { kind: 'routine', routine: morning, cards: [first, second] },
    ]);
    expect(pileEntries([first, second, other], [morning])).toEqual([
      { kind: 'routine', routine: morning, cards: [first, second] },
      { kind: 'card', card: other },
    ]);
  });

  it('keeps routines apart', () => {
    const morning = routine('Morning', []);
    const evening = routine('Evening', []);
    const a = daily(morning.id);
    const b = daily(evening.id);
    expect(
      pileEntries([a, b], [morning, evening]).map((e) => e.kind === 'routine' && e.routine.name),
    ).toEqual(['Morning', 'Evening']);
  });

  it('a card whose routine is gone shows on its own', () => {
    const a = daily('deleted');
    expect(pileEntries([a], [])).toEqual([{ kind: 'card', card: a }]);
  });
});
