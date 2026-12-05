import { useEffect, useMemo, useState } from 'react';
import { hrefForFolder } from '@app/router';
import { isTodayFolder } from '@domain/advance';
import type { LocalDate } from '@domain/model';
import type { TabSettings } from '@domain/tabs';
import { boxSections, useAppStore } from '@state/index';
import { tallBox } from '@ui/MiniCardBox/layout';
import { MiniCardBox } from '@ui/MiniCardBox/MiniCardBox';

/** The widest the blown-up box is drawn, on a tablet or desktop. */
const MAX_WIDTH = 560;

function useViewportWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => {
      setWidth(window.innerWidth);
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return width;
}

/** Opens a folder of the card box: today's own folder is Today itself. */
function openFolder(tabId: string, today: LocalDate, settings: TabSettings) {
  window.location.hash = isTodayFolder(tabId, today, settings) ? '#/' : hrefForFolder(tabId);
}

/**
 * The user's card box drawn big, stretched front to back so every tab is easy to tap
 * (part 6.4): tap a tab to open that folder. Tabs show only the folder's name, as on a real
 * box (no card counts).
 */
export function CardBoxPicker({
  margin,
  onOpen,
}: {
  /** Room left free beside the box, in px, out of the screen's width. */
  margin: number;
  /** After a folder is opened (e.g. to close the overlay). */
  onOpen?: () => void;
}) {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const today = useAppStore((s) => s.today);
  const sections = useMemo(
    () => boxSections(settings, categories, cards, today),
    [settings, categories, cards, today],
  );
  const width = Math.max(200, Math.min(MAX_WIDTH, useViewportWidth() - margin));
  const cardCount = sections.reduce((n, section) => n + section.cards.length, 0);
  const geometry = useMemo(
    () => tallBox(sections.length, width, { cardCount }),
    [sections.length, width, cardCount],
  );
  return (
    <MiniCardBox
      label="Card box"
      sections={sections}
      width={width}
      geometry={geometry}
      showLabels
      onOpenTab={(tabId) => {
        openFolder(tabId, today, settings);
        onOpen?.();
      }}
    />
  );
}
