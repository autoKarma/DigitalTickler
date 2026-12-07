import { describe, expect, it } from 'vitest';
import { active, CATEGORIES, d } from '../advance/testkit';
import type { Card } from '../model/card';
import { kindOf } from '../model/category';
import type { MetricsSettings } from '../model/metrics';
import type { RecurrenceRule } from '../model/recurrence';
import { covers, metricsWindow } from './window';

const GLOBAL: MetricsSettings = {
  enabled: true,
  resetInterval: 'auto',
  completeColor: null,
  skipColor: null,
  display: 'ratio',
};

const window = (card: Card, today: string, settings: MetricsSettings = GLOBAL) =>
  metricsWindow({ card, kind: kindOf(card.categoryId, CATEGORIES), settings, today: d(today) });

const rule = (freq: RecurrenceRule['freq'], interval = 1): RecurrenceRule => ({
  freq,
  interval,
  start: d('2026-01-15'),
  end: { type: 'never' },
});

describe('metricsWindow', () => {
  it('starts a Weekly or Monthly card with no set day at the first of the year (D-175)', () => {
    for (const tabId of ['weekly', 'monthly']) {
      expect(
        window(active({ categoryId: 'recurring', tabId, recurrence: null }), '2026-12-04'),
      ).toEqual({ from: d('2026-01-01') });
    }
  });

  it('starts a daily card at the first of the month', () => {
    expect(window(active({ categoryId: 'daily' }), '2026-12-04')).toEqual({
      from: d('2026-12-01'),
    });
    expect(window(active({ categoryId: 'daily' }), '2026-03-01')).toEqual({
      from: d('2026-03-01'),
    });
  });

  it('starts a weekly or monthly card on Jan 1', () => {
    const card = active({ categoryId: 'recurring', recurrence: rule('monthly') });
    expect(window(card, '2026-12-04')).toEqual({ from: d('2026-01-01') });
    expect(window(card, '2024-02-29')).toEqual({ from: d('2024-01-01') });
  });

  it('needs every record for a manual card that was never reset', () => {
    const card = active({ categoryId: 'recurring', recurrence: rule('yearly') });
    expect(window(card, '2026-12-04')).toEqual({ from: null });
  });

  it('starts at the last manual reset', () => {
    const card: Card = {
      ...active({ categoryId: 'recurring', recurrence: rule('yearly') }),
      metricsResetOn: d('2026-06-10'),
    };
    expect(window(card, '2026-12-04')).toEqual({ from: d('2026-06-10') });
    const daily: Card = { ...active({ categoryId: 'daily' }), metricsResetOn: d('2026-12-03') };
    expect(window(daily, '2026-12-04')).toEqual({ from: d('2026-12-03') });
  });

  it('follows the global and the card setting', () => {
    const daily = active({ categoryId: 'daily' });
    expect(window(daily, '2026-12-04', { ...GLOBAL, resetInterval: 'year' })).toEqual({
      from: d('2026-01-01'),
    });
    expect(window({ ...daily, metrics: { resetInterval: 'manual' } }, '2026-12-04')).toEqual({
      from: null,
    });
  });

  it('counts a one-time card all time, or since its reset', () => {
    const card = active({ categoryId: 'oneTime' });
    expect(window(card, '2026-12-04')).toEqual({ from: null });
    expect(window({ ...card, metricsResetOn: d('2026-11-30') }, '2026-12-04')).toEqual({
      from: d('2026-11-30'),
    });
  });

  it('needs nothing for cards without metrics', () => {
    expect(window(active({ categoryId: 'idea' }), '2026-12-04')).toBeNull();
    expect(window(active({ categoryId: 'project' }), '2026-12-04')).toBeNull();
    expect(
      window({ ...active({ categoryId: 'daily' }), status: 'draft' }, '2026-12-04'),
    ).toBeNull();
    expect(
      window(active({ categoryId: 'daily' }), '2026-12-04', { ...GLOBAL, enabled: false }),
    ).toBeNull();
    expect(
      window({ ...active({ categoryId: 'oneTime' }), metrics: { enabled: false } }, '2026-12-04'),
    ).toBeNull();
    expect(
      metricsWindow({
        card: active({ categoryId: 'oneTime' }),
        kind: undefined,
        settings: GLOBAL,
        today: d('2026-12-04'),
      }),
    ).toBeNull();
  });
});

describe('covers', () => {
  it('tells whether loaded records reach back far enough', () => {
    expect(covers(null, { from: null })).toBe(true);
    expect(covers(null, { from: d('2026-12-01') })).toBe(true);
    expect(covers(d('2026-12-01'), { from: null })).toBe(false);
    expect(covers(d('2026-12-01'), { from: d('2026-12-01') })).toBe(true);
    expect(covers(d('2026-12-01'), { from: d('2026-12-02') })).toBe(true);
    expect(covers(d('2026-12-02'), { from: d('2026-12-01') })).toBe(false);
  });
});
