import { useMemo } from 'react';
import { Page } from '@ui/Page/Page';
import { boxSections, useAppStore } from '@state/index';
import { MiniCardBox } from '@ui/MiniCardBox/MiniCardBox';

/** The whole card box (WL 3). Opening tabs and moving cards arrive in part 7.1. */
export default function CardBoxPage() {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const today = useAppStore((s) => s.today);
  const sections = useMemo(
    () => boxSections(settings, categories, cards, today),
    [settings, categories, cards, today],
  );
  return (
    <Page title="Card box">
      <MiniCardBox label="Your card box" sections={sections} width={340} showLabels />
      <p>Opening a tab to see its cards is coming soon.</p>
    </Page>
  );
}
