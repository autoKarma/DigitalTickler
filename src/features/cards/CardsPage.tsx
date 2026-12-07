import { useCallback, useMemo, useState } from 'react';
import { typeName } from '@domain/cards/typeOptions';
import { hrefFor, hrefForCard } from '@app/router';
import { pauseDate, subtaskMenuTabs, type FileTarget } from '@domain/advance';
import { wouldPause } from '@domain/cards/bulk';
import {
  browseCards,
  DEFAULT_QUERY,
  type CardQuery,
  type CardRow,
  type CardSort,
  type DueFilter,
} from '@domain/cards/browse';
import {
  kindOf,
  type Card,
  type CardStatus,
  type CategoryId,
  type FolderView,
  type LocalDate,
  type RecurrenceRule,
} from '@domain/model';
import { tabLayout } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { FolderMenu } from '@features/today/FolderMenu';
import { PausedTag } from '@features/today/PausedTag';
import { pausedLabel } from '@features/today/pausedLabel';
import type { BulkChange } from '@state/appStore';
import { useAppStore } from '@state/index';
import { useZoneNames } from '@features/zones/useZoneName';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { PauseIcon } from '@ui/icons/icons';
import { Page } from '@ui/Page/Page';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { cardSwatch, swatchVars } from '@ui/theme/theme';
import { cardColorPresets } from '@ui/tokens/palette';
import { useTheme } from '@ui/theme/useTheme';
import boxStyles from '@features/cardBox/CardBox.module.css';
import { BulkBar } from './BulkBar';
import {
  archiveMessage,
  cardCount,
  deleteMessage,
  moveMessage,
  restoreMessage,
  colorMessage,
  metricsMessage,
  retypeMessage,
} from './bulkMessages';
import { ChangeTypeSheet } from './ChangeTypeSheet';
import { ChoiceButton } from './ChoiceButton';
import { ColorSheet } from './ColorSheet';
import { MetricsSheet } from './MetricsSheet';
import { FilterChip, type ChipOption } from './FilterChip';
import { PauseDialog } from './PauseDialog';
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
 * the cards in the box by default. A tap opens a card's editor. Select (part 7.2b, D-135)
 * ticks cards instead, for Move, Change type, Archive / Restore and Delete, each with Undo.
 */
export default function CardsPage() {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const routines = useAppStore((s) => s.routines);
  const zones = useAppStore((s) => s.zones);
  const today = useAppStore((s) => s.today);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const store = useAppStore((s) => s);
  const [query, setQuery] = useState<CardQuery>(DEFAULT_QUERY);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [sheet, setSheet] = useState<'move' | 'type' | 'more' | 'color' | 'metrics' | null>(null);
  const [pausing, setPausing] = useState<{ target: FileTarget; ask: Card[] } | null>(null);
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
    query.projectId !== null ||
    query.zoneId !== null;

  // Only cards on screen count as selected, so an action never reaches a card out of sight.
  const picked = useMemo(() => {
    const shown = new Map(rows.map((r) => [r.card.id, r.card]));
    return selected.flatMap((id) => shown.get(id) ?? []);
  }, [selected, rows]);
  const allShown = rows.length > 0 && rows.every((r) => selected.includes(r.card.id));
  const toggle = useCallback((id: string) => {
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }, []);
  const stopSelecting = () => {
    setSelecting(false);
    setSelected([]);
    setSheet(null);
  };
  const closeSheet = () => {
    setSheet(null);
  };
  const where = (target: FileTarget) =>
    'date' in target
      ? formatShortDate(target.date)
      : (tabs.find((t) => t.id === target.tabId)?.label ?? target.tabId);

  /** Runs a bulk action, then says what it did, with Undo. */
  const run = async (action: Promise<BulkChange>, message: (change: BulkChange) => string) => {
    stopSelecting();
    const change = await action;
    store.showToast({
      message: message(change),
      ...(change.changed.length > 0 && {
        actionLabel: 'Undo',
        onAction: () => void store.undoBulk(change),
      }),
    });
  };
  const ids = picked.map((c) => c.id);
  /** Move: repeating cards that would be paused are asked about first (D-136). */
  const move = (target: FileTarget) => {
    const ask = picked.filter((c) =>
      wouldPause(c, kindOf(c.categoryId, categories) ?? 'oneTime', target, today, settings),
    );
    if (ask.length > 0) {
      setSheet(null);
      setPausing({ target, ask });
      return;
    }
    moveNow(target, new Set());
  };
  const moveNow = (target: FileTarget, pause: ReadonlySet<string>) => {
    setPausing(null);
    void run(store.bulkMove(ids, target, pause), (change) =>
      moveMessage(change, where(target), {
        paused: change.changed.filter((id) => pause.has(id)).length,
        dated: pauseDate(target, today, settings) !== null,
      }),
    );
  };
  const retype = (categoryId: CategoryId, rules: Record<string, RecurrenceRule | null>) => {
    const name = categories.find((c) => c.id === categoryId)?.name ?? '';
    void run(store.bulkRetype(ids, categoryId, rules), (change) => retypeMessage(change, name));
  };
  const remove = async () => {
    stopSelecting();
    const deleted = await store.deleteAll(ids);
    store.showToast({
      message: deleteMessage(deleted.length),
      actionLabel: 'Undo',
      onAction: () => void store.restoreAll(deleted),
    });
  };

  const setView = (next: FolderView) => {
    if (next !== view) void updateSettings({ cardsView: next });
  };

  return (
    <Page
      title="Cards"
      back={{ href: hrefFor('cards'), label: 'Cards/Zones' }}
      actions={
        <div className={styles.headerActions}>
          {selecting ? (
            <>
              <button
                type="button"
                className={styles.headerButton}
                disabled={rows.length === 0}
                onClick={() => {
                  setSelected(allShown ? [] : rows.map((r) => r.card.id));
                }}
              >
                {allShown ? 'Select none' : 'Select all'}
              </button>
              <button type="button" className={styles.headerButton} onClick={stopSelecting}>
                Done
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.headerButton}
              disabled={rows.length === 0}
              onClick={() => {
                setSelecting(true);
              }}
            >
              Select
            </button>
          )}
          {/* Out of the way while selecting: the row has Select all and Done then. */}
          {!selecting && (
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
          )}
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
          {zones.length > 0 && (
            <FilterChip
              name="Zone"
              options={[...zones]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((z) => ({ value: z.id, label: z.name }))}
              selected={query.zoneId === null ? [] : [query.zoneId]}
              onChange={([zoneId]) => {
                set({ zoneId: zoneId ?? null });
              }}
              onClear={
                query.zoneId !== null
                  ? () => {
                      set({ zoneId: null });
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
        <CardList
          rows={rows}
          label={(row) => whereLabel(row.where, tabs)}
          selection={selecting ? { selected, toggle } : null}
        />
      ) : (
        <CardGrid
          rows={rows}
          categoryName={(row) => typeName(row.card, categories, settings.mode)}
          selection={selecting ? { selected, toggle } : null}
          today={today}
        />
      )}

      {selecting && (
        <>
          <div className={styles.selecting} />
          <BulkBar
            count={picked.length}
            archived={picked.length > 0 && picked.every((c) => c.status === 'archived')}
            onMove={() => {
              setSheet('move');
            }}
            onChangeType={() => {
              setSheet('type');
            }}
            onArchive={() => void run(store.bulkArchive(ids), archiveMessage)}
            onRestore={() => void run(store.bulkRestore(ids), restoreMessage)}
            onMore={() => {
              setSheet('more');
            }}
            onDelete={() => void remove()}
          />
        </>
      )}
      <FolderMenu
        card={sheet === 'move' ? (picked[0] ?? null) : null}
        // As for an idea: Someday is pinned below the list, always in view (D-115).
        kind="idea"
        tabs={subtaskMenuTabs(today, settings)}
        mode="tap"
        today={today}
        fromBox
        title={`Move ${cardCount(picked.length)} to…`}
        onFile={move}
        onClose={() => {
          setSheet(null);
        }}
      />
      {pausing && (
        <PauseDialog
          cards={pausing.ask}
          where={where(pausing.target)}
          dated={pauseDate(pausing.target, today, settings) !== null}
          onDone={(pause) => {
            moveNow(pausing.target, pause);
          }}
          onCancel={() => {
            setPausing(null);
          }}
        />
      )}
      {sheet === 'more' && (
        <Sheet title={`More for ${cardCount(picked.length)}`} onClose={closeSheet}>
          <div className={styles.choiceList}>
            <ChoiceButton
              label="Color"
              detail="Give the cards a color of their own, or their type’s again."
              onClick={() => {
                setSheet('color');
              }}
            />
            <ChoiceButton
              label="Metrics"
              detail="Turn the cards’ metrics on or off."
              onClick={() => {
                setSheet('metrics');
              }}
            />
            <Button variant="quiet" onClick={closeSheet}>
              Cancel
            </Button>
          </div>
        </Sheet>
      )}
      {sheet === 'color' && (
        <ColorSheet
          cards={picked}
          onApply={(color) => {
            const name = cardColorPresets.find((p) => p.color === color)?.name ?? null;
            void run(store.bulkColor(ids, color), (change) => colorMessage(change, name));
          }}
          onClose={closeSheet}
        />
      )}
      {sheet === 'metrics' && (
        <MetricsSheet
          cards={picked}
          settingsOn={settings.metrics.enabled}
          onApply={(choice) => {
            void run(store.bulkMetrics(ids, choice), (change) => metricsMessage(change, choice));
          }}
          onClose={closeSheet}
        />
      )}
      {sheet === 'type' && (
        <ChangeTypeSheet
          cards={picked}
          categories={categories}
          today={today}
          weekStart={settings.weekStartsOn}
          onApply={retype}
          onClose={() => {
            setSheet(null);
          }}
        />
      )}
    </Page>
  );
}

/** While selecting: which cards are ticked, and how to tick one. */
interface Selection {
  selected: readonly string[];
  toggle: (id: string) => void;
}

/**
 * One row per card: its color down the left, its title, and where it is. While selecting,
 * the row is a checkbox.
 */
function CardList({
  rows,
  label,
  selection,
}: {
  rows: readonly CardRow[];
  label: (row: CardRow) => string;
  selection: Selection | null;
}) {
  const theme = useTheme();
  return (
    <ul className={boxStyles.list} aria-label="Cards">
      {rows.map((row) => {
        const title = row.card.title || 'Untitled';
        const style = swatchVars(cardSwatch(theme, row.card));
        const content = (
          <>
            <span className={boxStyles.rowTitle}>{title}</span>
            <span className={boxStyles.rowKind}>
              {row.paused && <PauseIcon size="1em" className={styles.rowPause} />}
              {row.paused && <span className={styles.visuallyHidden}>Paused, </span>}
              {label(row)}
            </span>
          </>
        );
        if (!selection) {
          return (
            <li key={row.card.id}>
              <a className={boxStyles.row} href={hrefForCard(row.card.id)} style={style}>
                {content}
              </a>
            </li>
          );
        }
        const checked = selection.selected.includes(row.card.id);
        return (
          <li key={row.card.id}>
            <label
              className={[boxStyles.row, styles.row].join(' ')}
              style={style}
              data-selected={checked || undefined}
            >
              <input
                type="checkbox"
                className={styles.check}
                checked={checked}
                onChange={() => {
                  selection.toggle(row.card.id);
                }}
              />
              {content}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** The cards as card faces; a tap anywhere on one opens it. */
function CardGrid({
  rows,
  categoryName,
  selection,
  today,
}: {
  rows: readonly CardRow[];
  categoryName: (row: CardRow) => string;
  selection: Selection | null;
  today: LocalDate;
}) {
  const zoneNames = useZoneNames();
  return (
    <CardSlotGrid label="Cards">
      {rows.map((row) => {
        const paused = row.paused ? pausedLabel(row.card, today) : undefined;
        return (
          <CardSlot key={row.card.id}>
            <div className={boxStyles.slotCard}>
              <IndexCard
                categoryId={row.card.categoryId}
                tabId={row.card.tabId}
                color={row.card.color}
                categoryLabel={categoryName(row)}
                zone={row.card.zoneId === null ? undefined : zoneNames.get(row.card.zoneId)}
                title={row.card.title || 'Untitled'}
                metrics={<CardMetricsStrip card={row.card} />}
                badge={paused && <PausedTag label={paused} />}
                overlay={
                  selection ? (
                    <label
                      className={styles.gridPick}
                      data-selected={selection.selected.includes(row.card.id) || undefined}
                    >
                      <input
                        type="checkbox"
                        className={styles.check}
                        aria-label={row.card.title || 'Untitled'}
                        checked={selection.selected.includes(row.card.id)}
                        onChange={() => {
                          selection.toggle(row.card.id);
                        }}
                      />
                    </label>
                  ) : (
                    <a
                      className={styles.cover}
                      href={hrefForCard(row.card.id)}
                      aria-label={`Open ${row.card.title || 'Untitled'}`}
                    />
                  )
                }
              />
            </div>
          </CardSlot>
        );
      })}
    </CardSlotGrid>
  );
}
