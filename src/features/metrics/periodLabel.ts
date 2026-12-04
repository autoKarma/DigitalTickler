import type { MetricsPeriod } from '@domain/metrics';
import { formatShortDate } from '@features/cardEditor/formatShortDate';

/** What the numbers cover, for screen readers. */
export function periodLabel({ interval, start }: MetricsPeriod): string {
  if (interval === 'month' && start?.endsWith('-01')) return 'this month';
  if (interval === 'year' && start?.endsWith('-01-01')) return 'this year';
  return start === null ? 'so far' : `since ${formatShortDate(start)}`;
}
