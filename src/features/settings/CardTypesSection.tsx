import { useState } from 'react';
import type { Category } from '@domain/model';
import { useAppStore } from '@state/index';
import { categorySwatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { CardTypeSheet, type CardTypeDraft } from './CardTypeSheet';
import { cardsCount, FREQUENCY_LABELS } from './wording';
import styles from './Settings.module.css';

/**
 * Card types (WL 5, 5.9; part 7.3b, D-152): every type as a row, tapped to edit in a sheet,
 * and "Add a card type" at the end.
 */
export function CardTypesSection() {
  const theme = useTheme();
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const addCategory = useAppStore((s) => s.addCategory);
  const editCategory = useAppStore((s) => s.editCategory);
  const deleteCategory = useAppStore((s) => s.deleteCategory);
  const undoDeleteCategory = useAppStore((s) => s.undoDeleteCategory);
  const showToast = useAppStore((s) => s.showToast);
  /** The type being edited, 'new', or null when no sheet is open. */
  const [open, setOpen] = useState<Category | 'new' | null>(null);

  const kindName = (category: Category) =>
    categories.find((c) => c.id === category.kind)?.name ?? category.kind;
  const describe = (category: Category) =>
    [
      category.builtIn ? 'Built-in' : `Works like ${kindName(category)}`,
      category.defaultFrequency && `new cards: ${FREQUENCY_LABELS[category.defaultFrequency]}`,
    ]
      .filter(Boolean)
      .join(' · ');

  const editing = open === 'new' || open === null ? undefined : open;
  const ofType = editing ? cards.filter((c) => c.categoryId === editing.id) : [];

  const save = (draft: CardTypeDraft) =>
    editing
      ? editCategory(editing.id, {
          ...(!editing.builtIn && { name: draft.name }),
          color: draft.color,
          defaultFrequency: draft.defaultFrequency,
        })
      : addCategory({
          name: draft.name,
          kind: draft.kind,
          color: draft.color ?? '',
          defaultFrequency: draft.defaultFrequency,
        });

  const remove = async (toId: string) => {
    if (!editing) return;
    setOpen(null);
    const deletion = await deleteCategory(editing.id, toId);
    if (!deletion) return;
    const moved = deletion.cards.length;
    showToast({
      message:
        moved > 0
          ? `Deleted “${deletion.category.name}”. Moved ${cardsCount(moved)} to ${deletion.to.name}.`
          : `Deleted “${deletion.category.name}”.`,
      actionLabel: 'Undo',
      onAction: () => void undoDeleteCategory(deletion),
    });
  };

  return (
    <section className={styles.section} aria-labelledby="settings-types">
      <h2 id="settings-types" className={styles.heading}>
        Card types
      </h2>
      <ul className={styles.rows} aria-labelledby="settings-types">
        {categories.map((category) => (
          <li key={category.id}>
            <button
              type="button"
              className={styles.row}
              onClick={() => {
                setOpen(category);
              }}
            >
              <span
                className={styles.chip}
                style={{ background: categorySwatch(theme, category.id).paper }}
                aria-hidden="true"
              />
              <span className={styles.rowText}>
                <span className={styles.rowName}>{category.name}</span>
                <span className={styles.hint}>{describe(category)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className={styles.addRow}
        onClick={() => {
          setOpen('new');
        }}
      >
        + Add a card type
      </button>
      {open !== null && (
        <CardTypeSheet
          category={editing}
          categories={categories}
          cardCount={ofType.length}
          ownColorCount={ofType.filter((c) => c.color !== null).length}
          onSave={save}
          onDelete={(toId) => void remove(toId)}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </section>
  );
}
