import type { CSSProperties } from 'react';
import { swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import type { TabColorId } from '@ui/tokens/palette';
import styles from './TabDivider.module.css';

export interface TabDividerProps {
  label: string;
  /** Tab color family: day (pink), future (blue) or archive (purple). */
  colorId: TabColorId;
  /** Which of `positions` staggered slots the tab sits in, like real dividers (0-based). */
  position?: number;
  positions?: number;
  /** The tab currently open. */
  active?: boolean;
  /** When set, the tab is a button (e.g. to open or file into this tab). */
  onSelect?: (() => void) | undefined;
}

/** A tab divider from the card box (WL 5). Purely presentational. */
export function TabDivider({
  label,
  colorId,
  position = 0,
  positions = 1,
  active = false,
  onSelect,
}: TabDividerProps) {
  const theme = useTheme();
  const count = Math.max(1, Math.floor(positions));
  const slot = Math.min(count - 1, Math.max(0, Math.floor(position)));
  const visible = Math.min(count, 3);
  const width = 100 / visible;
  const offset = count === 1 ? 0 : (slot / (count - 1)) * (100 - width);
  const style = {
    ...swatchVars(theme.tabs[colorId]),
    '--tab-width': `${String(width)}%`,
    '--tab-offset': `${String(offset)}%`,
  } as CSSProperties;
  const className = [styles.divider, active ? styles.active : ''].filter(Boolean).join(' ');

  return (
    <div className={className} style={style} data-tab-color={colorId}>
      {onSelect === undefined ? (
        <span className={styles.tab}>{label}</span>
      ) : (
        <button type="button" className={styles.tab} onClick={onSelect} aria-pressed={active}>
          {label}
        </button>
      )}
      <div className={styles.body} />
    </div>
  );
}
