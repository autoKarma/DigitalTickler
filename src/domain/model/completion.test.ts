import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { completionProblems, createCompletion, type CompletionRecord } from './completion';
import { sequentialIds } from './ids';
import { localDate } from './localDate';

const ctx = () => ({ clock: fixedClock('2026-12-02T21:15:00Z'), newId: sequentialIds('rec') });

describe('createCompletion', () => {
  it('records an outcome for a card on a day', () => {
    expect(
      createCompletion({ cardId: 'c1', date: localDate('2026-12-01'), outcome: 'skipped' }, ctx()),
    ).toEqual<CompletionRecord>({
      id: 'rec-1',
      cardId: 'c1',
      date: localDate('2026-12-01'),
      outcome: 'skipped',
      routineId: null,
      recordedAt: '2026-12-02T21:15:00.000Z',
    });
  });

  it('can belong to a routine', () => {
    expect(
      createCompletion(
        { cardId: 'c1', date: localDate('2026-12-02'), outcome: 'completed', routineId: 'r1' },
        ctx(),
      ).routineId,
    ).toBe('r1');
  });
});

describe('completionProblems', () => {
  const base = createCompletion(
    { cardId: 'c1', date: localDate('2026-12-02'), outcome: 'blank' },
    ctx(),
  );
  const codes = (r: CompletionRecord) => completionProblems(r).map((p) => p.code);

  it('accepts all three outcomes', () => {
    for (const outcome of ['completed', 'skipped', 'blank'] as const) {
      expect(codes({ ...base, outcome })).toEqual([]);
    }
  });

  it('rejects an invalid date, an unknown outcome and a missing card', () => {
    expect(codes({ ...base, date: '2026-13-01' as never })).toEqual(['invalidDate']);
    expect(codes({ ...base, outcome: 'missed' as never })).toEqual(['invalidOutcome']);
    expect(codes({ ...base, cardId: '' })).toEqual(['cardRequired']);
  });
});
