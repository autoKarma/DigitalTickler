/**
 * Metrics settings (WL 7.5): global defaults that a single card can override.
 * The engine that computes a card's metrics is `@domain/metrics` (part 4.1).
 */
import { isHexColor, problem, type Problem } from './problem';

export const RESET_INTERVALS = ['auto', 'month', 'year', 'manual'] as const;
/**
 * When a card's counts reset. `auto` follows the wish list: monthly for daily tasks and tasks
 * that recur several times a week, yearly for weekly and monthly tasks, manual otherwise.
 */
export type ResetInterval = (typeof RESET_INTERVALS)[number];

export const METRICS_DISPLAYS = ['ratio', 'percent'] as const;
/** How the numbers read: "12/15" (completed / tracked) or "80%" (part 4.3). */
export type MetricsDisplay = (typeof METRICS_DISPLAYS)[number];

export interface MetricsSettings {
  enabled: boolean;
  resetInterval: ResetInterval;
  /** Null = the theme's slightly darker shade of the card color. */
  completeColor: string | null;
  /** Null = the theme's light gray. */
  skipColor: string | null;
  display: MetricsDisplay;
}

export type MetricsOverride = Partial<MetricsSettings>;

export type MetricsProblemCode = 'invalidColor' | 'invalidResetInterval' | 'invalidMetricsDisplay';

/** A field missing from the override (or undefined) follows the global setting. */
export function resolveMetricsSettings(
  global: MetricsSettings,
  override: MetricsOverride | null,
): MetricsSettings {
  const resolved = { ...global };
  if (override) {
    for (const key of Object.keys(override) as (keyof MetricsSettings)[]) {
      if (override[key] !== undefined) Object.assign(resolved, { [key]: override[key] });
    }
  }
  return resolved;
}

/**
 * The card's override with one field set, or removed when `value` is undefined (back to
 * the global setting). Null when nothing is left to override.
 */
export function withMetricsOverride<K extends keyof MetricsSettings>(
  override: MetricsOverride | null,
  key: K,
  value: MetricsSettings[K] | undefined,
): MetricsOverride | null {
  const next = Object.fromEntries(
    Object.entries({ ...override, [key]: value } as Record<string, unknown>).filter(
      ([, v]) => v !== undefined,
    ),
  ) as MetricsOverride;
  return Object.keys(next).length > 0 ? next : null;
}

export function metricsOverrideProblems(
  override: MetricsOverride | null,
  field = 'metrics',
): Problem<MetricsProblemCode>[] {
  if (!override) return [];
  const problems: Problem<MetricsProblemCode>[] = [];
  for (const key of ['completeColor', 'skipColor'] as const) {
    const color = override[key];
    if (color != null && !isHexColor(color))
      problems.push(problem('invalidColor', `${field}.${key}`));
  }
  if (
    override.resetInterval !== undefined &&
    !(RESET_INTERVALS as readonly string[]).includes(override.resetInterval)
  ) {
    problems.push(problem('invalidResetInterval', `${field}.resetInterval`));
  }
  if (
    override.display !== undefined &&
    !(METRICS_DISPLAYS as readonly string[]).includes(override.display)
  ) {
    problems.push(problem('invalidMetricsDisplay', `${field}.display`));
  }
  return problems;
}
