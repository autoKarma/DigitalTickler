import { MetricsStrip } from '@ui/MetricsStrip/MetricsStrip';
import type { DayMark } from './demoData';

/** The metrics strip with made-up days, for the style guide. */
export function SampleMetrics({ days }: { days: DayMark[] }) {
  const completed = days.filter((d) => d === 'completed').length;
  const skipped = days.filter((d) => d === 'skipped').length;
  return (
    <MetricsStrip
      metrics={{
        type: 'grid',
        cells: days.map((state) => ({ state })),
        completed,
        skipped,
        tracked: completed + skipped,
      }}
    />
  );
}

export function SampleSkipCount({ skips }: { skips: number }) {
  return <MetricsStrip metrics={{ type: 'skips', skipped: skips }} />;
}
