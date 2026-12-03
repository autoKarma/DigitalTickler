import { Page } from '@ui/Page/Page';
import { useAppStore } from '@state/index';
import { formatLongDate } from './formatDate';

/** Today's cards (WL 8.1). The card layout itself arrives in part 3.4. */
export default function TodayPage() {
  const today = useAppStore((s) => s.today);
  return (
    <Page title="Today" subtitle={formatLongDate(today)}>
      <p>No cards for today yet.</p>
    </Page>
  );
}
