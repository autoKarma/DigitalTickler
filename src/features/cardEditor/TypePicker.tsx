import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Category, CategoryId } from '@domain/model';
import { typeAbbreviations } from '@domain/cards/typeLabels';
import { typeOptions, type TypeOption } from '@domain/cards/typeOptions';
import { swatchVars, typeSwatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './CardEditor.module.css';

export interface TypePickerProps {
  categories: readonly Category[];
  /** The picked choice: a category id, or an option's key when `options` is given. */
  value: CategoryId;
  onChange: (key: CategoryId) => void;
  /** The choices, when they aren't simply the types (Weekly and Monthly, D-174). */
  options?: readonly TypeOption[] | undefined;
}

/** Whether any type's full name is wider than its button. */
function namesOverflow(group: HTMLElement): boolean {
  return Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]')).some((button) => {
    const full = button.querySelector<HTMLElement>('[data-full]');
    if (!full) return false;
    const style = getComputedStyle(button);
    const room =
      button.clientWidth -
      parseFloat(style.paddingLeft || '0') -
      parseFloat(style.paddingRight || '0');
    return room > 0 && full.offsetWidth > room + 0.5;
  });
}

/**
 * Short labels while the full names don't fit their buttons (D-161). The buttons keep their
 * width either way (equal columns), so switching can't flip back and forth.
 */
function useShortLabels(group: RefObject<HTMLElement | null>): boolean {
  const [short, setShort] = useState(false);
  useLayoutEffect(() => {
    const element = group.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      setShort(namesOverflow(element));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    void document.fonts.ready.then(measure);
    return () => {
      observer.disconnect();
    };
  }, [group]);
  return short;
}

/**
 * The card types as buttons just off the card (WL 7.4.6), each in its own color. On a phone
 * they sit in rows of five, the built-in types first, so they take one row until custom
 * types add a second (D-138, D-161). Names that don't fit shrink to a letter or two; the
 * full name is still read out and shown on hover.
 */
export function TypePicker({ categories, value, onChange, options }: TypePickerProps) {
  const theme = useTheme();
  const group = useRef<HTMLDivElement>(null);
  const short = useShortLabels(group);
  const ordered = useMemo(
    () => options ?? typeOptions(categories, 'daysSeasons'),
    [options, categories],
  );
  const labels = useMemo(() => typeAbbreviations(ordered.map((c) => c.name)), [ordered]);
  return (
    <div
      ref={group}
      className={styles.types}
      role="radiogroup"
      aria-label="Card type"
      data-short={short || undefined}
    >
      {ordered.map((option, i) => (
        <button
          key={option.key}
          type="button"
          role="radio"
          aria-checked={option.key === value}
          aria-label={option.name}
          title={option.name}
          className={styles.type}
          style={swatchVars(typeSwatch(theme, option))}
          onClick={() => {
            onChange(option.key);
          }}
        >
          <span className={styles.typeFull} data-full aria-hidden="true">
            {option.name}
          </span>
          <span className={styles.typeShort} aria-hidden="true">
            {labels[i]}
          </span>
        </button>
      ))}
    </div>
  );
}
