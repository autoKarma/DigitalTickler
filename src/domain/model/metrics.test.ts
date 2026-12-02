import { describe, expect, it } from 'vitest';
import { metricsOverrideProblems, resolveMetricsSettings } from './metrics';
import { defaultSettings } from './settings';

describe('resolveMetricsSettings', () => {
  const global = defaultSettings().metrics;

  it('uses the global settings when the card has no override', () => {
    expect(resolveMetricsSettings(global, null)).toEqual(global);
  });

  it('lets the card override individual fields', () => {
    expect(resolveMetricsSettings(global, { enabled: false, completeColor: '#ff0000' })).toEqual({
      ...global,
      enabled: false,
      completeColor: '#ff0000',
    });
  });
});

describe('metricsOverrideProblems', () => {
  it('accepts no override and an empty one', () => {
    expect(metricsOverrideProblems(null)).toEqual([]);
    expect(metricsOverrideProblems({})).toEqual([]);
  });

  it('rejects bad colors and intervals', () => {
    expect(
      metricsOverrideProblems({ skipColor: 'x', resetInterval: 'never' as never }).map(
        (p) => p.code,
      ),
    ).toEqual(['invalidColor', 'invalidResetInterval']);
  });
});
