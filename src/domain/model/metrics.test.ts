import { describe, expect, it } from 'vitest';
import {
  metricsOverrideProblems,
  resolveMetricsSettings,
  withMetricsOverride,
  type MetricsOverride,
} from './metrics';
import { defaultSettings } from './settings';

describe('resolveMetricsSettings', () => {
  const global = defaultSettings().metrics;

  it('uses the global settings when the card has no override', () => {
    expect(resolveMetricsSettings(global, null)).toEqual(global);
  });

  it('lets the card override individual fields', () => {
    expect(
      resolveMetricsSettings(global, {
        enabled: false,
        completeColor: '#ff0000',
        display: 'percent',
      }),
    ).toEqual({
      ...global,
      enabled: false,
      completeColor: '#ff0000',
      display: 'percent',
    });
  });

  it('keeps a null color override: the default shade, whatever the global color', () => {
    expect(
      resolveMetricsSettings({ ...global, skipColor: '#cccccc' }, { skipColor: null }).skipColor,
    ).toBeNull();
  });

  it('ignores fields set to undefined', () => {
    const override = { enabled: undefined, resetInterval: 'year' } as unknown as MetricsOverride;
    expect(resolveMetricsSettings(global, override)).toEqual({ ...global, resetInterval: 'year' });
  });
});

describe('withMetricsOverride', () => {
  it('sets one field on a card with no override', () => {
    expect(withMetricsOverride(null, 'display', 'percent')).toEqual({ display: 'percent' });
  });

  it('changes one field and keeps the others', () => {
    expect(withMetricsOverride({ enabled: false }, 'resetInterval', 'year')).toEqual({
      enabled: false,
      resetInterval: 'year',
    });
  });

  it('keeps a null color: the default shade', () => {
    expect(withMetricsOverride(null, 'completeColor', null)).toEqual({ completeColor: null });
  });

  it('removes a field set back to the global value (undefined)', () => {
    expect(
      withMetricsOverride({ enabled: false, display: 'percent' }, 'display', undefined),
    ).toEqual({ enabled: false });
  });

  it('returns null when nothing is overridden any more', () => {
    expect(withMetricsOverride({ enabled: false }, 'enabled', undefined)).toBeNull();
    expect(withMetricsOverride(null, 'enabled', undefined)).toBeNull();
  });

  it('does not change the override it was given', () => {
    const before: MetricsOverride = { enabled: false };
    withMetricsOverride(before, 'enabled', true);
    expect(before).toEqual({ enabled: false });
  });
});

describe('metricsOverrideProblems', () => {
  it('accepts no override and an empty one', () => {
    expect(metricsOverrideProblems(null)).toEqual([]);
    expect(metricsOverrideProblems({})).toEqual([]);
  });

  it('accepts every valid field', () => {
    expect(
      metricsOverrideProblems({
        enabled: false,
        resetInterval: 'manual',
        completeColor: '#aabbcc',
        skipColor: null,
        display: 'percent',
      }),
    ).toEqual([]);
  });

  it('rejects bad colors, intervals and displays', () => {
    expect(
      metricsOverrideProblems({
        skipColor: 'x',
        resetInterval: 'never' as never,
        display: 'stars' as never,
      }).map((p) => [p.code, p.field]),
    ).toEqual([
      ['invalidColor', 'metrics.skipColor'],
      ['invalidResetInterval', 'metrics.resetInterval'],
      ['invalidMetricsDisplay', 'metrics.display'],
    ]);
  });
});
