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

export interface MetricsSettings {
  enabled: boolean;
  resetInterval: ResetInterval;
  /** Null = the theme's slightly darker shade of the card color. */
  completeColor: string | null;
  /** Null = the theme's light gray. */
  skipColor: string | null;
}

export type MetricsOverride = Partial<MetricsSettings>;

export type MetricsProblemCode = 'invalidColor' | 'invalidResetInterval';

export function resolveMetricsSettings(
  global: MetricsSettings,
  override: MetricsOverride | null,
): MetricsSettings {
  return { ...global, ...override };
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
  return problems;
}
