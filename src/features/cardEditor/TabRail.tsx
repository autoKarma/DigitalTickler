import { useDroppable } from '@dnd-kit/core';
import type { Tab, TabId } from '@domain/model';
import { swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './TabRail.module.css';
import { dragLabel } from '@ui/dnd/announcements';

export interface TabRailProps {
  tabs: readonly Tab[];
  /** The tab the card would be filed in now (from its date), highlighted. */
  current: TabId | null;
  /** Files the card in the tab: dropping on it, tapping it or pressing Enter (D-078). */
  onFile: (tabId: TabId) => void;
  disabled?: boolean;
  /** A column on every screen size (the Today view's slide-out menu, D-083). */
  column?: boolean;
}

/**
 * The user's tab dividers beside the card (part 3.3): drop the card on one, or tap it, to
 * file the card there. A strip under the card on phones, a column on wide screens.
 */
export function TabRail({ tabs, current, onFile, disabled = false, column = false }: TabRailProps) {
  return (
    <div
      className={styles.rail}
      role="group"
      aria-label="File in a tab"
      data-column={column || undefined}
    >
      {tabs.map((tab) => (
        <RailTab
          key={tab.id}
          tab={tab}
          current={tab.id === current}
          disabled={disabled}
          onFile={onFile}
        />
      ))}
    </div>
  );
}

function RailTab({
  tab,
  current,
  disabled,
  onFile,
}: {
  tab: Tab;
  current: boolean;
  disabled: boolean;
  onFile: (tabId: TabId) => void;
}) {
  const theme = useTheme();
  const { setNodeRef, isOver } = useDroppable({ id: tab.id, data: dragLabel(tab.label) });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={styles.tab}
      style={swatchVars(theme.tabs[tab.colorId])}
      data-over={isOver || undefined}
      data-tab={tab.id}
      aria-current={current || undefined}
      aria-label={`File in ${tab.label}`}
      disabled={disabled}
      onClick={() => {
        onFile(tab.id);
      }}
    >
      {tab.label}
    </button>
  );
}
