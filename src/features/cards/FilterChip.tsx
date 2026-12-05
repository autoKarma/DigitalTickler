import { useEffect, useId, useRef, useState } from 'react';
import { CloseIcon } from '@ui/icons/icons';
import styles from './Cards.module.css';

export interface ChipOption {
  value: string;
  label: string;
}

export interface FilterChipProps {
  /** The chip's name, e.g. "Type". */
  name: string;
  options: readonly ChipOption[];
  /** The values picked. A single-choice chip has at most one. */
  selected: readonly string[];
  /** Several values (checkboxes) or one (radio buttons). */
  multiple?: boolean;
  onChange: (values: string[]) => void;
  /** Shown filled, with an ✕ that calls this, when the filter is narrowing the list. */
  onClear?: (() => void) | undefined;
  /** What the chip says when it isn't narrowing anything, e.g. "Sort: Box order". */
  summary?: string | undefined;
}

/**
 * A filter on the Cards page (part 7.2a): a chip that opens a small menu of options below
 * the chip row. Escape, a tap outside or Done closes it.
 */
export function FilterChip({
  name,
  options,
  selected,
  multiple = false,
  onChange,
  onClear,
  summary,
}: FilterChipProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  const labels = options.filter((o) => selected.includes(o.value)).map((o) => o.label);
  const active = onClear !== undefined;
  const text = active
    ? `${name}: ${labels.length === 1 ? (labels[0] ?? '') : String(labels.length)}`
    : (summary ?? name);

  const toggle = (value: string) => {
    if (!multiple) {
      onChange([value]);
      setOpen(false);
      return;
    }
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  return (
    <div ref={wrapper} className={styles.chipWrap}>
      <span className={styles.chip} data-active={active || undefined}>
        <button
          ref={button}
          type="button"
          className={styles.chipButton}
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => {
            setOpen((value) => !value);
          }}
        >
          {text}
          <span aria-hidden="true"> ▾</span>
        </button>
        {active && (
          <button
            type="button"
            className={styles.chipClear}
            aria-label={`Clear ${name}`}
            onClick={onClear}
          >
            <CloseIcon size="0.9em" />
          </button>
        )}
      </span>
      {open && (
        <div id={menuId} className={styles.menu} role="dialog" aria-label={name}>
          <fieldset className={styles.menuOptions}>
            <legend className={styles.visuallyHidden}>{name}</legend>
            {options.map((option) => (
              <label key={option.value} className={styles.option}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={menuId}
                  checked={selected.includes(option.value)}
                  onChange={() => {
                    toggle(option.value);
                  }}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>
          {multiple && (
            <button
              type="button"
              className={styles.menuDone}
              onClick={() => {
                setOpen(false);
                button.current?.focus();
              }}
            >
              Done
            </button>
          )}
        </div>
      )}
    </div>
  );
}
