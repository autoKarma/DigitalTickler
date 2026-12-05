import { useMemo, useState } from 'react';
import { hrefForCard } from '@app/router';
import {
  browseCards,
  DEFAULT_QUERY,
  type CardQuery,
  type CardRow,
  type CardSort,
  type DueFilter,
} from '@domain/cards/browse';
import type { CardStatus, FolderView } from '@domain/model';
import { tabLayout } from '@domain/tabs';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { useAppStore } from '@state/index';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { Page } from '@ui/Page/Page';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import boxStyles from '@features/cardBox/CardBox.module.css';
import { FilterChip, type ChipOption } from './FilterChip';
import styles from './Cards.module.css';
import { whereLabel } from './whereLabel';

const STATUS_OPTIONS: readonly ChipOption[] = [
  { value: 'active', label: 'In the box' },
  { value: 'done', label: 'Done' },
  { value: 'archived', label: 'Archived' },
  { value: 'draft', label: 'Drafts' },
];

const DUE_OPTIONS: readonly ChipOption[] = [
  { value: 'any', label: 'Any time' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'none', label: 'No date' },
];

const SORT_OPTIONS: readonly ChipOption[] = [
  { value: 'box', label: 'Box order' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'type', label: 'Type' },
  { value: 'newest', label: 'Newest first' },
  { value: 'updated', label: 'Recently changed' },
];

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v) => b.includes(v));

/**
 * Cards (part 7.2a, WL 7.10): every card, wherever it is, as a list or a grid of card
 * faces. Search, filter chips (type, folder, status, due, routine, project) and a sort;
 * the cards in the box by default. A tap opens a card's editor.
 */
export default function CardsPage() {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const routines = useAppStore((s) => s.routines);
  const today = useAppStore((s) => s.today);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [query, setQuery] = useState<CardQuery>(DEFAULT_QUERY);
  const view = settings.cardsView;

  const tabs = useMemo(() => tabLayout(today, settings).tabs, [today, settings]);
  const rows = useMemo(
    () => browseCards({ cards, categories, today, settings, query }),
    [cards, categories, today, settings, query],
  );
  const projects = useMemo(
    () =>
      cards
        .filter((c) => c.categoryId === 'project' && c.status !== 'draft')
        .sort((a, b) => a.title.localeCompare(b.title)),
    [cards],
  );

  const set = (changes: Partial<CardQuery>) => {
    setQuery((q) => ({ ...q, ...changes }));
  };
  const filtered =
    query.search.trim() !== '' ||
    query.categoryIds.length > 0 ||
    query.tabIds.length > 0 ||
    !sameSet(query.statuses, DEFAULT_QUERY.statuses) ||
    query.due !== 'any' ||
    query.routineId !== null ||
    query.projectId !== null;

  const setView = (next: FolderView) => {
    if (next !== view) void updateSettings({ cardsView: next });
  };

  return (
    <Page
      title="Cards"
      actions={
        <div className={boxStyles.viewSwitch} role="group" aria-label="Show cards as">
          {(['list', 'cards'] as const).map((option) => (
            <button
              key={option}
              type="button"
              className={boxStyles.viewOption}
              aria-pressed={view === option}
              onClick={() => {
                setView(option);
              }}
            >
              {option === 'list' ? 'List' : 'Grid'}
            </button>
          ))}
        </div>
      }
    >
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.search}
          placeholder="Search cards…"
          aria-label="Search cards"
          value={query.search}
          onChange={(event) => {
            set({ search: event.target.value });
          }}
        />
        <div className={styles.chips} role="group" aria-label="Filters">
          <FilterChip
            name="Type"
            multiple
            options={categories.map((c) => ({ value: c.id, label: c.name }))}
            selected={query.categoryIds}
            onChange={(categoryIds) => {
              set({ categoryIds });
            }}
            onClear={
              query.categoryIds.length > 0
                ? () => {
                    set({ categoryIds: [] });
                  }
                : undefined
            }
          />
          <FilterChip
            name="Folder"
            multiple
            options={tabs.map((t) => ({ value: t.id, label: t.label }))}
            selected={query.tabIds}
            onChange={(tabIds) => {
              set({ tabIds });
            }}
            onClear={
              query.tabIds.length > 0
                ? () => {
                    set({ tabIds: [] });
                  }
                : undefined
            }
          />
          <FilterChip
            name="Status"
            multiple
            options={STATUS_OPTIONS}
            selected={query.statuses}
            onChange={(statuses) => {
              // At least one status: unticking the last one goes back to the default.
              set({
                statuses:
                  statuses.length === 0 ? DEFAULT_QUERY.statuses : (statuses as CardStatus[]),
              });
            }}
            onClear={
              sameSet(query.statuses, DEFAULT_QUERY.statuses)
                ? undefined
                : () => {
                    set({ statuses: DEFAULT_QUERY.statuses });
                  }
            }
          />
          <FilterChip
            name="Due"
            options={DUE_OPTIONS}
            selected={[query.due]}
            onChange={([due]) => {
              set({ due: (due ?? 'any') as DueFilter });
            }}
            onClear={
              query.due !== 'any'
                ? () => {
                    set({ due: 'any' });
                  }
                : undefined
            }
          />
          {routines.length > 0 && (
            <FilterChip
              name="Routine"
              options={routines.map((r) => ({ value: r.id, label: r.name }))}
              selected={query.routineId === null ? [] : [query.routineId]}
              onChange={([routineId]) => {
                set({ routineId: routineId ?? null });
              }}
              onClear={
                query.routineId !== null
                  ? () => {
                      set({ routineId: null });
                    }
                  : undefined
              }
            />
          )}
          {projects.length > 0 && (
            <FilterChip
              name="Project"
              options={projects.map((p) => ({ value: p.id, label: p.title }))}
              selected={query.projectId === null ? [] : [query.projectId]}
              onChange={([projectId]) => {
                set({ projectId: projectId ?? null });
              }}
              onClear={
                query.projectId !== null
                  ? () => {
                      set({ projectId: null });
                    }
                  : undefined
              }
            />
          )}
          <FilterChip
            name="Sort"
            options={SORT_OPTIONS}
            selected={[query.sort]}
            summary={`Sort: ${SORT_OPTIONS.find((o) => o.value === query.sort)?.label ?? ''}`}
            onChange={([sort]) => {
              set({ sort: (sort ?? 'box') as CardSort });
            }}
          />
        </div>
      </div>

      <p className={styles.count} role="status">
        {rows.length === 1 ? '1 card' : `${String(rows.length)} cards`}
      </p>

      {rows.length === 0 ? (
        <div className={styles.empty}>
          <p>{filtered ? 'No cards match.' : 'No cards yet.'}</p>
          {filtered && (
            <button
              type="button"
              className={styles.clearAll}
              onClick={() => {
                setQuery({ ...DEFAULT_QUERY, sort: query.sort });
              }}
            >
              Clear search and filters
            </button>
          )}
        </div>
      ) : view === 'list' ? (
        <CardList rows={rows} label={(row) => whereLabel(row.where, tabs)} />
      ) : (
        <CardGrid
          rows={rows}
          categoryName={(row) => categories.find((c) => c.id === row.card.categoryId)?.name ?? ''}
        />
      )}
    </Page>
  );
}

/** One row per card: its color down the left, its title, and where it is. */
function CardList({ rows, label }: { rows: readonly CardRow[]; label: (row: CardRow) => string }) {
  const theme = useTheme();
  return (
    <ul className={boxStyles.list} aria-label="Cards">
      {rows.map((row) => (
        <li key={row.card.id}>
          <a
            className={boxStyles.row}
            href={hrefForCard(row.card.id)}
            style={swatchVars(categorySwatch(theme, row.card.categoryId))}
          >
            <span className={boxStyles.rowTitle}>{row.card.title || 'Untitled'}</span>
            <span className={boxStyles.rowKind}>{label(row)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The cards as card faces; a tap anywhere on one opens it. */
function CardGrid({
  rows,
  categoryName,
}: {
  rows: readonly CardRow[];
  categoryName: (row: CardRow) => string;
}) {
  return (
    <CardSlotGrid label="Cards">
      {rows.map((row) => (
        <CardSlot key={row.card.id}>
          <div className={boxStyles.slotCard}>
            <IndexCard
              categoryId={row.card.categoryId}
              categoryLabel={categoryName(row)}
              title={row.card.title || 'Untitled'}
              metrics={<CardMetricsStrip card={row.card} />}
              overlay={
                <a
                  className={styles.cover}
                  href={hrefForCard(row.card.id)}
                  aria-label={`Open ${row.card.title || 'Untitled'}`}
                />
              }
            />
          </div>
        </CardSlot>
      ))}
    </CardSlotGrid>
  );
}
