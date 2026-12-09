import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { sequentialIds } from './ids';
import { createRoutine, routineProblems, type Routine } from './routine';

const ctx = () => ({ clock: fixedClock('2026-12-02T06:00:00Z'), newId: sequentialIds('r') });

describe('createRoutine', () => {
  it('creates an empty routine with a trimmed name', () => {
    expect(createRoutine({ name: ' Morning ' }, ctx())).toEqual<Routine>({
      id: 'r-1',
      name: 'Morning',
      cardIds: [],
      dayPart: null,
      dayPlace: null,
      ownerId: null,
      createdAt: '2026-12-02T06:00:00.000Z',
      updatedAt: '2026-12-02T06:00:00.000Z',
    });
  });

  it('keeps the given card order', () => {
    expect(createRoutine({ name: 'Evening', cardIds: ['b', 'a'] }, ctx()).cardIds).toEqual([
      'b',
      'a',
    ]);
  });
});

describe('routineProblems', () => {
  const base = createRoutine({ name: 'Morning', cardIds: ['a', 'b'] }, ctx());
  const codes = (r: Routine) => routineProblems(r).map((p) => p.code);

  it('accepts a valid routine', () => {
    expect(codes(base)).toEqual([]);
  });

  it('requires a name', () => {
    expect(codes({ ...base, name: ' ' })).toEqual(['nameRequired']);
  });

  it('rejects a card listed twice', () => {
    expect(codes({ ...base, cardIds: ['a', 'b', 'a'] })).toEqual(['duplicateCard']);
  });

  it('accepts a remembered area on Today, and flags a broken one (D-182)', () => {
    expect(codes({ ...base, dayPart: 'morning', dayPlace: 1 })).toEqual([]);
    expect(codes({ ...base, dayPart: null, dayPlace: 1 })).toEqual(['invalidDayPart']);
  });
});
